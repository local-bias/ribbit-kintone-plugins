import { getAppId, getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { Font } from '@pdfme/common';
import { Alert, Button, Dialog, Loader, rbToast } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Download } from 'lucide-react';
import {
  Component,
  type ErrorInfo,
  type FC,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { designerModalAtom, isDesignerModalOpenAtom } from '@/config/states/designer';
import { currentAppFieldsAtom, templateListRefreshCountAtom } from '@/config/states/kintone';
import { fontsConfigAtom, templateAppConfigAtom } from '@/config/states/plugin';
import { type KintoneFieldSummary, summarizeKintoneFields } from '@/lib/ai/mapping-types';
import type { PdfAcroFormField } from '@/lib/ai/pdf-analyzer';
import {
  addItemFromPalettePayload,
  addItemsFromAcroFormFields,
  addSubtableAllColumnsRow,
  buildSamplePreviewData,
  cleanOrphanedBindings,
  deleteSchemaItemsFromDocument,
  duplicateSchemaItemsInDocument,
  getSchemasForTarget,
  initializeContinuationFromFirstPage,
  removeBindingFromDocument,
  renameSchemaItemInDocument,
  reorderSchemaItemInDocument,
  setSchemasForTarget,
  updateSchemasForTarget,
  upsertBindingInDocument,
} from '@/lib/editor/document-ops';
import { alignSchemaItems, clamp, roundMm } from '@/lib/editor/geometry';
import {
  canRedoHistory,
  canUndoHistory,
  createEditorHistory,
  type EditorHistory,
  pushEditorHistory,
  redoEditorHistory,
  replaceEditorPresent,
  undoEditorHistory,
} from '@/lib/editor/history';
import { type LoadedPdfBackdrop, loadPdfBackdrop } from '@/lib/editor/pdf-renderer';
import type {
  AlignmentAction,
  EditorPageTarget,
  EditorSchemaItem,
  PageMetrics,
  PaletteDragPayload,
} from '@/lib/editor/types';
import { GUEST_SPACE_ID } from '@/lib/global';
import { DEFAULT_FONT_DISPLAY_NAMES, resolvePdfmeFonts } from '@/lib/pdf/font-loader';
import { generateRecordPdf, triggerBrowserDownload } from '@/lib/pdf/generator';
import { extractReferenceTableMetas } from '@/lib/reference-table';
import { saveTemplateAsset } from '@/lib/template-repository';
import type { FieldBinding, ReportTemplateDocument } from '@/schema/report-template';
import { EditorToolbar } from './editor-toolbar';
import { InspectorPanel, type RightInspectorTab } from './inspector-panel';
import { MappingCanvas } from './mapping-canvas';
import { PaletteSidebar } from './palette-sidebar';

const isEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  // 文字揃えを選択した直後も、エディタの元に戻す・やり直すを使えるようにする。
  if (target instanceof HTMLInputElement && target.type === 'radio') return false;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
};

const isInteractiveControl = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (isEditableElement(target)) return true;
  if (target.closest('input, button, a, [role="combobox"], [role="option"], [role="menuitem"]')) {
    return true;
  }
  return false;
};

const DesignerModalContent: FC = () => {
  const [modalState, setModalState] = useAtom(designerModalAtom);
  const templateApp = useAtomValue(templateAppConfigAtom);
  const fonts = useAtomValue(fontsConfigAtom);
  const appFields = useAtomValue(currentAppFieldsAtom);
  const setRefreshCount = useSetAtom(templateListRefreshCountAtom);

  const [relatedPropsMap, setRelatedPropsMap] = useState<
    Map<string, { properties?: Record<string, kintoneAPI.FieldProperty>; error?: string }>
  >(() => new Map());

  const fields = useMemo(
    () => summarizeKintoneFields(appFields, relatedPropsMap),
    [appFields, relatedPropsMap]
  );

  const [history, setHistory] = useState<EditorHistory<ReportTemplateDocument> | null>(null);
  const historyRef = useRef<EditorHistory<ReportTemplateDocument> | null>(null);
  historyRef.current = history;

  const [activeTarget, setActiveTarget] = useState<EditorPageTarget>({
    kind: 'page',
    pageIndex: 0,
  });
  const [selectedNames, setSelectedNames] = useState<ReadonlySet<string>>(new Set());
  const [rightTab, setRightTab] = useState<RightInspectorTab>('inspector');
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [gridMm, setGridMm] = useState(1);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewPdf, setPreviewPdf] = useState<{
    bytes: Uint8Array;
    url: string;
    fileName: string;
  } | null>(null);

  const [baseBackdrop, setBaseBackdrop] = useState<{
    loading: boolean;
    data: LoadedPdfBackdrop | null;
  }>({ loading: false, data: null });

  const [contBackdrop, setContBackdrop] = useState<{
    loading: boolean;
    data: LoadedPdfBackdrop | null;
  }>({ loading: false, data: null });

  const defaultPresetFontName = DEFAULT_FONT_DISPLAY_NAMES[fonts.defaultPreset];
  const [fontState, setFontState] = useState<{
    loading: boolean;
    font: Font | null;
    primaryFontName: string;
    error: string | null;
  }>({ loading: false, font: null, primaryFontName: defaultPresetFontName, error: null });

  const openSessionIdRef = useRef<string | null>(null);
  const editorRootRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const batchBeforeDocRef = useRef<ReportTemplateDocument | null>(null);
  const previewRequestIdRef = useRef(0);

  const isOpen = modalState.open;
  const assetRecordId = modalState.open ? modalState.asset.recordId : null;
  const assetCustomFontBytes = modalState.open ? modalState.asset.customFontBytes : null;
  const assetCustomFontName = modalState.open ? modalState.asset.customFontName : '';
  const effectiveBasePdf = modalState.open
    ? (modalState.pendingBasePdf?.bytes ?? modalState.asset.basePdfBytes)
    : null;
  const effectiveContinuationPdf = modalState.open
    ? (modalState.pendingContinuationPdf?.bytes ?? modalState.asset.continuationPdfBytes)
    : null;

  // モーダル開閉時のセッション初期化・リソースクリア
  useEffect(() => {
    if (!modalState.open) {
      openSessionIdRef.current = null;
      previewRequestIdRef.current += 1;
      batchBeforeDocRef.current = null;
      isDraggingRef.current = false;
      setHistory(null);
      setSelectedNames(new Set());
      setSaveError(null);
      setConfirmDiscardOpen(false);
      setPreviewLoading(false);
      setPreviewPdf(null);
      return;
    }
    const sessionKey = `${modalState.asset.recordId}`;
    if (openSessionIdRef.current !== sessionKey) {
      openSessionIdRef.current = sessionKey;
      previewRequestIdRef.current += 1;
      batchBeforeDocRef.current = null;
      isDraggingRef.current = false;
      setHistory(createEditorHistory(modalState.draftDocument));
      setActiveTarget({ kind: 'page', pageIndex: 0 });
      setSelectedNames(new Set());
      setRightTab('inspector');
      setZoom(1);
      setSaveError(null);
      setConfirmDiscardOpen(false);
      setPreviewLoading(false);
      setPreviewPdf(null);
    }
  }, [modalState]);

  // 関連レコード一覧の参照先アプリからフィールド定義（ラベル・型）を並列取得
  useEffect(() => {
    if (!isOpen) return;
    const metas = extractReferenceTableMetas(appFields);
    const relatedAppIds = Array.from(new Set(metas.map((m) => m.relatedAppId)));
    if (relatedAppIds.length === 0) {
      setRelatedPropsMap(new Map());
      return;
    }
    let cancelled = false;
    Promise.all(
      relatedAppIds.map(
        async (
          relatedAppId
        ): Promise<
          [string, { properties?: Record<string, kintoneAPI.FieldProperty>; error?: string }]
        > => {
          try {
            const { properties } = await getFormFields({
              app: relatedAppId,
              guestSpaceId: GUEST_SPACE_ID,
            });
            return [relatedAppId, { properties }];
          } catch (error) {
            return [
              relatedAppId,
              { error: error instanceof Error ? error.message : String(error) },
            ];
          }
        }
      )
    ).then((entries) => {
      if (!cancelled) {
        setRelatedPropsMap(new Map(entries));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, appFields]);

  // テストプレビュー URL の解放
  useEffect(() => {
    return () => {
      if (previewPdf?.url) {
        URL.revokeObjectURL(previewPdf.url);
      }
    };
  }, [previewPdf]);

  // アンマウント時に進行中のテストプレビュー要求を無効化し、Object URL リークや閉鎖後の不要トーストを防ぐ
  useEffect(() => {
    return () => {
      previewRequestIdRef.current += 1;
    };
  }, []);

  // 下敷き PDF レンダリング＆AcroForm 抽出
  useEffect(() => {
    if (!isOpen || !effectiveBasePdf || effectiveBasePdf.byteLength === 0) {
      setBaseBackdrop({ loading: false, data: null });
      return;
    }
    let cancelled = false;
    let loaded: LoadedPdfBackdrop | null = null;
    // 前回の Object URL は cleanup で revoke されるため即座に null へ切り替える
    setBaseBackdrop({ loading: true, data: null });

    loadPdfBackdrop(effectiveBasePdf)
      .then((res) => {
        if (cancelled) {
          res.dispose();
          return;
        }
        loaded = res;
        setBaseBackdrop({ loading: false, data: res });
        if (res.renderWarning) {
          rbToast.warning(res.renderWarning);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setBaseBackdrop({ loading: false, data: null });
          rbToast.error(
            `下敷き PDF の解析に失敗しました: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      });

    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [isOpen, effectiveBasePdf]);

  // 続紙 PDF レンダリング
  useEffect(() => {
    if (!isOpen || !effectiveContinuationPdf || effectiveContinuationPdf.byteLength === 0) {
      setContBackdrop({ loading: false, data: null });
      return;
    }
    let cancelled = false;
    let loaded: LoadedPdfBackdrop | null = null;
    setContBackdrop({ loading: true, data: null });

    loadPdfBackdrop(effectiveContinuationPdf, { maxRenderPages: 1 })
      .then((res) => {
        if (cancelled) {
          res.dispose();
          return;
        }
        loaded = res;
        setContBackdrop({ loading: false, data: res });
        if (res.renderWarning) {
          rbToast.warning(res.renderWarning);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setContBackdrop({ loading: false, data: null });
          rbToast.error(
            `続紙 PDF の解析に失敗しました: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      });

    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [isOpen, effectiveContinuationPdf]);

  // フォント事前ロード（キャンバス操作をブロックせずにバックグラウンド実行）
  useEffect(() => {
    if (!assetRecordId) return;
    let cancelled = false;
    setFontState({
      loading: true,
      font: null,
      primaryFontName: DEFAULT_FONT_DISPLAY_NAMES[fonts.defaultPreset],
      error: null,
    });

    resolvePdfmeFonts({
      fontConfig: fonts,
      customFontBytes: assetCustomFontBytes,
      customFontName: assetCustomFontName,
    })
      .then(({ font, primaryFontName }) => {
        if (!cancelled) {
          setFontState({ loading: false, font, primaryFontName, error: null });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setFontState({
            loading: false,
            font: null,
            primaryFontName: DEFAULT_FONT_DISPLAY_NAMES[fonts.defaultPreset],
            error: error instanceof Error ? error.message : String(error),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assetRecordId, assetCustomFontBytes, assetCustomFontName, fonts]);

  const doc = history?.present ?? (modalState.open ? modalState.draftDocument : null);

  const commitDocument = useCallback(
    (nextDoc: ReportTemplateDocument) => {
      batchBeforeDocRef.current = null;
      const current = historyRef.current;
      const nextHistory = current
        ? pushEditorHistory(current, nextDoc)
        : createEditorHistory(nextDoc);
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      setModalState((prev) =>
        prev.open ? { ...prev, dirty: true, draftDocument: nextDoc } : prev
      );
    },
    [setModalState]
  );

  const commitDocumentFromLatest = useCallback(
    (updater: (latestDoc: ReportTemplateDocument) => ReportTemplateDocument) => {
      const current = historyRef.current;
      if (!current) return;
      const nextDoc = updater(current.present);
      if (Object.is(nextDoc, current.present)) return;
      commitDocument(nextDoc);
    },
    [commitDocument]
  );

  const liveReplaceDocument = useCallback(
    (nextDoc: ReportTemplateDocument) => {
      const current = historyRef.current;
      const nextHistory = current
        ? replaceEditorPresent(current, nextDoc)
        : createEditorHistory(nextDoc);
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      setModalState((prev) =>
        prev.open ? { ...prev, dirty: true, draftDocument: nextDoc } : prev
      );
    },
    [setModalState]
  );

  const handleUndo = useCallback(() => {
    const current = historyRef.current;
    if (!current || !canUndoHistory(current)) return;
    batchBeforeDocRef.current = null;
    const undone = undoEditorHistory(current);
    historyRef.current = undone;
    setHistory(undone);
    setModalState((ms) => (ms.open ? { ...ms, dirty: true, draftDocument: undone.present } : ms));
  }, [setModalState]);

  const handleRedo = useCallback(() => {
    const current = historyRef.current;
    if (!current || !canRedoHistory(current)) return;
    batchBeforeDocRef.current = null;
    const redone = redoEditorHistory(current);
    historyRef.current = redone;
    setHistory(redone);
    setModalState((ms) => (ms.open ? { ...ms, dirty: true, draftDocument: redone.present } : ms));
  }, [setModalState]);

  const hasBasePdf = Boolean(effectiveBasePdf && effectiveBasePdf.byteLength > 0);
  const basePdfPageCount = hasBasePdf ? (baseBackdrop.data?.pageCount ?? null) : null;
  const pageCount = Math.max(1, basePdfPageCount ?? 1, doc?.schemas.length ?? 1);

  // activeTarget が範囲外（Undoによるページ減少・改ページOFF 等）になった場合の安全な解決と補正
  const effectiveTarget: EditorPageTarget = useMemo(() => {
    if (activeTarget.kind === 'continuation') {
      return doc?.subtablePagination.enabled ? activeTarget : { kind: 'page', pageIndex: 0 };
    }
    if (activeTarget.pageIndex >= pageCount) {
      return { kind: 'page', pageIndex: Math.max(0, pageCount - 1) };
    }
    return activeTarget;
  }, [activeTarget, doc?.subtablePagination.enabled, pageCount]);

  useEffect(() => {
    if (
      effectiveTarget.kind !== activeTarget.kind ||
      (effectiveTarget.kind === 'page' &&
        activeTarget.kind === 'page' &&
        effectiveTarget.pageIndex !== activeTarget.pageIndex)
    ) {
      setActiveTarget(effectiveTarget);
      setSelectedNames(new Set());
    }
  }, [effectiveTarget, activeTarget]);

  const isContinuation = effectiveTarget.kind === 'continuation';
  const continuationInheritsFirstPage =
    isContinuation && (doc?.continuationSchemas.length ?? 0) === 0;

  const currentPageMetrics: PageMetrics = useMemo(() => {
    if (!doc) return { widthMm: 210, heightMm: 297 };
    if (isContinuation) {
      const contPage = contBackdrop.data?.pages[0] ?? baseBackdrop.data?.pages[0];
      if (contPage) return { widthMm: contPage.widthMm, heightMm: contPage.heightMm };
      return { widthMm: doc.blankPage.width, heightMm: doc.blankPage.height };
    }
    const basePage = baseBackdrop.data?.pages[effectiveTarget.pageIndex];
    if (basePage) return { widthMm: basePage.widthMm, heightMm: basePage.heightMm };
    return { widthMm: doc.blankPage.width, heightMm: doc.blankPage.height };
  }, [doc, isContinuation, effectiveTarget, baseBackdrop.data, contBackdrop.data]);

  const currentBackdropUrl = useMemo(() => {
    if (isContinuation) {
      return contBackdrop.data?.pages[0]?.imageUrl ?? baseBackdrop.data?.pages[0]?.imageUrl ?? null;
    }
    return baseBackdrop.data?.pages[effectiveTarget.pageIndex]?.imageUrl ?? null;
  }, [isContinuation, effectiveTarget, baseBackdrop.data, contBackdrop.data]);

  const currentBackdropLoading = isContinuation
    ? contBackdrop.loading || (effectiveContinuationPdf === null && baseBackdrop.loading)
    : baseBackdrop.loading;

  const currentItems: readonly EditorSchemaItem[] = useMemo(() => {
    if (!doc) return [];
    if (continuationInheritsFirstPage) {
      return doc.schemas[0] ?? [];
    }
    return getSchemasForTarget(doc, effectiveTarget);
  }, [doc, effectiveTarget, continuationInheritsFirstPage]);

  const handleRequestClose = useCallback(() => {
    if (saving) return;
    if (modalState.open && modalState.dirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    setModalState({ open: false });
  }, [saving, modalState, setModalState]);

  const handleDeleteSelected = useCallback(() => {
    if (!doc || selectedNames.size === 0 || continuationInheritsFirstPage) return;
    const next = deleteSchemaItemsFromDocument(doc, effectiveTarget, selectedNames);
    commitDocument(next);
    setSelectedNames(new Set());
  }, [doc, selectedNames, continuationInheritsFirstPage, effectiveTarget, commitDocument]);

  const handleDuplicateSelected = useCallback(() => {
    if (!doc || selectedNames.size === 0 || continuationInheritsFirstPage) return;
    const { document: nextDoc, createdNames } = duplicateSchemaItemsInDocument(
      doc,
      effectiveTarget,
      selectedNames,
      currentPageMetrics
    );
    commitDocument(nextDoc);
    setSelectedNames(new Set(createdNames));
  }, [
    doc,
    selectedNames,
    continuationInheritsFirstPage,
    effectiveTarget,
    currentPageMetrics,
    commitDocument,
  ]);

  // キーボードショートカット（エディタが開いている間のみ有効）
  useEffect(() => {
    if (!isOpen || !doc || confirmDiscardOpen || previewPdf !== null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isDraggingRef.current) return;
      if (isEditableElement(event.target)) return;

      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        if (selectedNames.size > 0 && !continuationInheritsFirstPage) {
          event.preventDefault();
          handleDuplicateSelected();
        }
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (
          !isInteractiveControl(event.target) &&
          selectedNames.size > 0 &&
          !continuationInheritsFirstPage
        ) {
          event.preventDefault();
          handleDeleteSelected();
        }
        return;
      }
      if (event.key === 'Escape') {
        if (saving) return;
        event.preventDefault();
        if (selectedNames.size > 0) {
          setSelectedNames(new Set());
        } else {
          handleRequestClose();
        }
        return;
      }

      // 矢印キーで選択要素を微調整（通常 0.5mm / Shift 押下時 5mm）。ボタン・Combobox フォーカス時は干渉させない
      if (
        (event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          event.key === 'ArrowLeft' ||
          event.key === 'ArrowRight') &&
        !isInteractiveControl(event.target) &&
        selectedNames.size > 0 &&
        !continuationInheritsFirstPage
      ) {
        event.preventDefault();
        const step = event.shiftKey ? 5 : 0.5;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;

        const nextDoc = updateSchemasForTarget(doc, effectiveTarget, (items) =>
          items.map((item) => {
            if (!selectedNames.has(item.name)) return item;
            const nextX = roundMm(
              clamp(item.position.x + dx, 0, Math.max(0, currentPageMetrics.widthMm - item.width))
            );
            const nextY = roundMm(
              clamp(item.position.y + dy, 0, Math.max(0, currentPageMetrics.heightMm - item.height))
            );
            return { ...item, position: { x: nextX, y: nextY } };
          })
        );
        commitDocument(nextDoc);
      }
    };

    const rootNode = editorRootRef.current?.getRootNode();
    const target: EventTarget = rootNode instanceof ShadowRoot ? rootNode : window;
    target.addEventListener('keydown', handleKeyDown as EventListener);
    return () => {
      target.removeEventListener('keydown', handleKeyDown as EventListener);
    };
  }, [
    isOpen,
    doc,
    saving,
    confirmDiscardOpen,
    previewPdf,
    selectedNames,
    continuationInheritsFirstPage,
    effectiveTarget,
    currentPageMetrics,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleDeleteSelected,
    handleRequestClose,
    commitDocument,
  ]);

  if (!modalState.open || !doc) {
    return null;
  }

  const effectiveBasePdfName = modalState.pendingBasePdf?.name ?? modalState.asset.basePdfName;
  const effectiveContinuationPdfName =
    modalState.pendingContinuationPdf?.name ?? modalState.asset.continuationPdfName;

  const handleAddPalettePayload = (
    payload: PaletteDragPayload,
    dropPointMm?: { x: number; y: number }
  ) => {
    if (continuationInheritsFirstPage) return;
    const {
      document: nextDoc,
      createdName,
      autoConfiguredSubtable,
    } = addItemFromPalettePayload({
      doc,
      target: effectiveTarget,
      payload,
      page: currentPageMetrics,
      primaryFontName: fontState.primaryFontName,
      dropPointMm,
      totalPages: pageCount,
    });
    commitDocument(nextDoc);
    setSelectedNames(new Set([createdName]));
    setRightTab('inspector');
    if (autoConfiguredSubtable === 'pagination') {
      rbToast.info('明細行の複数行展開・自動改ページを有効化しました');
    } else if (autoConfiguredSubtable === 'repeater') {
      rbToast.info('追加サブテーブルの複数行展開を有効化しました');
    }
  };

  const handleAddSubtableRow = (subtable: KintoneFieldSummary) => {
    if (continuationInheritsFirstPage) return;
    const cols = subtable.subtableColumns ?? [];
    if (cols.length === 0) return;
    const {
      document: nextDoc,
      createdNames,
      autoConfiguredSubtable,
    } = addSubtableAllColumnsRow({
      doc,
      target: effectiveTarget,
      subtableCode: subtable.code,
      columns: cols,
      page: currentPageMetrics,
      primaryFontName: fontState.primaryFontName,
      totalPages: pageCount,
    });
    if (createdNames.length === 0) return;
    commitDocument(nextDoc);
    setSelectedNames(new Set(createdNames));
    setRightTab('inspector');
    const suffix =
      autoConfiguredSubtable === 'pagination'
        ? '（自動改ページを有効化）'
        : autoConfiguredSubtable === 'repeater'
          ? '（複数行展開を追加）'
          : '';
    rbToast.success(`${subtable.label} の ${createdNames.length} 列を横並び配置しました${suffix}`);
  };

  const handleAddAcroFormFields = (acroFields: readonly PdfAcroFormField[]) => {
    const { document: nextDoc, createdNames } = addItemsFromAcroFormFields({
      doc,
      acroFields,
      primaryFontName: fontState.primaryFontName,
    });
    if (createdNames.length === 0) return;
    commitDocument(nextDoc);
    const firstPageIdx = acroFields[0]?.pageIndex ?? 0;
    const targetPageNames = new Set((nextDoc.schemas[firstPageIdx] ?? []).map((i) => i.name));
    const selectedOnPage = createdNames.filter((name) => targetPageNames.has(name));
    setActiveTarget({ kind: 'page', pageIndex: firstPageIdx });
    setSelectedNames(new Set(selectedOnPage));
    setRightTab('inspector');
    rbToast.success(`${createdNames.length} 件の PDF 入力欄を配置しました`);
  };

  // 非同期完了時（固定画像読込等）にも最新 doc へ安全にパッチ適用する
  const handleUpdateSingleItem = (schemaName: string, patch: Record<string, unknown>) => {
    if (continuationInheritsFirstPage) return;
    commitDocumentFromLatest((latestDoc) =>
      updateSchemasForTarget(latestDoc, effectiveTarget, (items) =>
        items.map((item) => (item.name === schemaName ? { ...item, ...patch } : item))
      )
    );
  };

  const handleBeginBatchEdit = () => {
    if (continuationInheritsFirstPage) return;
    if (batchBeforeDocRef.current === null && historyRef.current) {
      batchBeforeDocRef.current = historyRef.current.present;
    }
  };

  const handleLiveUpdateSingleItem = (schemaName: string, patch: Record<string, unknown>) => {
    if (continuationInheritsFirstPage) return;
    const latestDoc = historyRef.current?.present ?? doc;
    if (batchBeforeDocRef.current === null) {
      batchBeforeDocRef.current = latestDoc;
    }
    const nextDoc = updateSchemasForTarget(latestDoc, effectiveTarget, (items) =>
      items.map((item) => (item.name === schemaName ? { ...item, ...patch } : item))
    );
    liveReplaceDocument(nextDoc);
  };

  const handleCommitBatchEdit = () => {
    const beforeDoc = batchBeforeDocRef.current;
    batchBeforeDocRef.current = null;
    const current = historyRef.current;
    if (!beforeDoc || !current || Object.is(beforeDoc, current.present)) return;
    const base = replaceEditorPresent(current, beforeDoc);
    const committed = pushEditorHistory(base, current.present);
    historyRef.current = committed;
    setHistory(committed);
  };

  const handleRenameItem = (oldName: string, newName: string) => {
    if (continuationInheritsFirstPage) {
      return { ok: false, error: '続紙を独立編集してから変更してください' };
    }
    const result = renameSchemaItemInDocument(doc, effectiveTarget, oldName, newName);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    if (result.newName !== oldName) {
      commitDocument(result.document);
      setSelectedNames(new Set([result.newName]));
    }
    return { ok: true };
  };

  const handleCommitCanvasItems = (
    beforeItems: EditorSchemaItem[],
    afterItems: EditorSchemaItem[]
  ) => {
    const current = historyRef.current;
    const baseDoc = current?.present ?? doc;
    const docBefore = setSchemasForTarget(baseDoc, effectiveTarget, beforeItems);
    const docAfter = setSchemasForTarget(baseDoc, effectiveTarget, afterItems);
    const base = current
      ? replaceEditorPresent(current, docBefore)
      : createEditorHistory(docBefore);
    const committed = pushEditorHistory(base, docAfter);
    historyRef.current = committed;
    setHistory(committed);
    setModalState((prev) => (prev.open ? { ...prev, dirty: true, draftDocument: docAfter } : prev));
  };

  const handleAlignSelected = (action: AlignmentAction) => {
    if (continuationInheritsFirstPage || selectedNames.size < 2) return;
    const nextDoc = updateSchemasForTarget(doc, effectiveTarget, (items) =>
      alignSchemaItems(items, selectedNames, action, currentPageMetrics)
    );
    commitDocument(nextDoc);
  };

  const handleAddBlankPage = () => {
    if (hasBasePdf) return;
    const nextPages = [...doc.schemas, []];
    commitDocument({ ...doc, schemas: nextPages });
    setActiveTarget({ kind: 'page', pageIndex: nextPages.length - 1 });
    setSelectedNames(new Set());
  };

  const handleRemoveCurrentPage = () => {
    if (effectiveTarget.kind !== 'page' || doc.schemas.length <= 1) return;
    const canDelete =
      !hasBasePdf || (basePdfPageCount !== null && effectiveTarget.pageIndex >= basePdfPageCount);
    if (!canDelete) return;
    const nextPages = doc.schemas.filter((_, idx) => idx !== effectiveTarget.pageIndex);
    commitDocument(cleanOrphanedBindings({ ...doc, schemas: nextPages }));
    setActiveTarget({ kind: 'page', pageIndex: Math.max(0, effectiveTarget.pageIndex - 1) });
    setSelectedNames(new Set());
  };

  const handleTestPreview = async () => {
    const requestId = previewRequestIdRef.current + 1;
    previewRequestIdRef.current = requestId;
    setPreviewLoading(true);
    try {
      const resolved =
        !fontState.loading && fontState.font
          ? { font: fontState.font, primaryFontName: fontState.primaryFontName }
          : await resolvePdfmeFonts({
              fontConfig: fonts,
              customFontBytes: assetCustomFontBytes,
              customFontName: assetCustomFontName,
            });

      if (previewRequestIdRef.current !== requestId) return;

      const latestDoc = historyRef.current?.present ?? doc;
      const { record: sampleRecord, externalTableRows } = buildSamplePreviewData(fields, latestDoc);
      const pdfBytes = await generateRecordPdf({
        asset: {
          ...modalState.asset,
          document: cleanOrphanedBindings(latestDoc),
          basePdfBytes: effectiveBasePdf,
          continuationPdfBytes: effectiveContinuationPdf,
        },
        record: sampleRecord,
        recordId: '1001',
        appId: String(getAppId() ?? '0'),
        font: resolved.font,
        primaryFontName: resolved.primaryFontName,
        externalTableRows,
      });

      if (previewRequestIdRef.current !== requestId) return;

      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPreviewPdf((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          bytes: pdfBytes,
          url,
          fileName: `${modalState.asset.name || 'preview'}_sample.pdf`,
        };
      });
    } catch (error) {
      if (previewRequestIdRef.current === requestId) {
        rbToast.error(
          `テスト PDF 生成に失敗しました: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    } finally {
      if (previewRequestIdRef.current === requestId) {
        setPreviewLoading(false);
      }
    }
  };

  const handleSaveToManagementApp = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const latestDoc = historyRef.current?.present ?? doc;
      const cleanedDocument = cleanOrphanedBindings(latestDoc);
      await saveTemplateAsset({
        templateApp,
        recordId: modalState.asset.recordId,
        document: cleanedDocument,
        newBasePdf: modalState.pendingBasePdf,
        newContinuationPdf: modalState.pendingContinuationPdf,
        guestSpaceId: GUEST_SPACE_ID,
      });
      setRefreshCount((c) => c + 1);
      setModalState({ open: false });
      rbToast.success('テンプレート管理アプリへ保存しました');
    } catch (error) {
      setSaveError(
        `テンプレート保存に失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog.Root
        open
        size='full'
        dismissible={false}
        aria-label={`帳票マッピングエディタ: ${modalState.asset.name}`}
      >
        <div
          ref={editorRootRef}
          className='flex h-full w-full flex-col overflow-hidden bg-bg text-fg'
        >
          <EditorToolbar
            templateName={modalState.asset.name}
            recordId={modalState.asset.recordId}
            basePdfName={effectiveBasePdfName}
            hasBasePdfField={Boolean(templateApp.basePdfFieldCode)}
            pageCount={pageCount}
            basePdfPageCount={basePdfPageCount}
            activeTarget={effectiveTarget}
            subtablePaginationEnabled={doc.subtablePagination.enabled}
            hasBasePdf={hasBasePdf}
            zoom={zoom}
            showGrid={showGrid}
            snapEnabled={snapEnabled}
            gridMm={gridMm}
            canUndo={history ? canUndoHistory(history) : false}
            canRedo={history ? canRedoHistory(history) : false}
            dirty={modalState.dirty}
            saving={saving}
            previewLoading={previewLoading}
            onChangeTarget={(nextTarget) => {
              setActiveTarget(nextTarget);
              setSelectedNames(new Set());
            }}
            onAddBlankPage={handleAddBlankPage}
            onRemoveCurrentBlankPage={handleRemoveCurrentPage}
            onZoomChange={setZoom}
            onToggleGrid={() => setShowGrid((v) => !v)}
            onToggleSnap={() => setSnapEnabled((v) => !v)}
            onChangeGridMm={setGridMm}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onUploadBasePdf={(file) => {
              setModalState((prev) =>
                prev.open ? { ...prev, dirty: true, pendingBasePdf: file } : prev
              );
              setActiveTarget({ kind: 'page', pageIndex: 0 });
              setSelectedNames(new Set());
            }}
            onOpenAiTab={() => setRightTab('ai')}
            onTestPreview={handleTestPreview}
            onSave={handleSaveToManagementApp}
            onClose={handleRequestClose}
          />

          {saveError && (
            <div className='shrink-0 border-b border-hairline px-4 py-2 bg-surface'>
              <Alert
                tone='destructive'
                action={
                  <Button variant='ghost' size='sm' onClick={() => setSaveError(null)}>
                    閉じる
                  </Button>
                }
              >
                {saveError}
              </Alert>
            </div>
          )}

          {fontState.error && (
            <div className='shrink-0 border-b border-hairline px-4 py-2 bg-surface'>
              <Alert tone='warning'>
                日本語フォントの事前読込に失敗しました（レイアウト編集は続行できます）:{' '}
                {fontState.error}
              </Alert>
            </div>
          )}

          {/* 3ペインメイン領域 */}
          <div className='flex flex-1 min-h-0 min-w-0'>
            <PaletteSidebar
              fields={fields}
              currentItems={currentItems}
              bindings={doc.bindings}
              selectedNames={selectedNames}
              acroFormFields={baseBackdrop.data?.acroFormFields ?? []}
              readOnly={continuationInheritsFirstPage}
              onAddPayload={(payload) => handleAddPalettePayload(payload)}
              onAddSubtableRow={handleAddSubtableRow}
              onSelectItem={(name, additive) => {
                if (additive) {
                  setSelectedNames((prev) => {
                    const next = new Set(prev);
                    if (next.has(name)) next.delete(name);
                    else next.add(name);
                    return next;
                  });
                } else {
                  setSelectedNames(new Set([name]));
                  setRightTab('inspector');
                }
              }}
              onDuplicateItem={(name) => {
                if (continuationInheritsFirstPage) return;
                const { document: nextDoc, createdNames } = duplicateSchemaItemsInDocument(
                  doc,
                  effectiveTarget,
                  new Set([name]),
                  currentPageMetrics
                );
                commitDocument(nextDoc);
                setSelectedNames(new Set(createdNames));
              }}
              onDeleteItem={(name) => {
                if (continuationInheritsFirstPage) return;
                commitDocument(
                  deleteSchemaItemsFromDocument(doc, effectiveTarget, new Set([name]))
                );
                setSelectedNames((prev) => {
                  const next = new Set(prev);
                  next.delete(name);
                  return next;
                });
              }}
              onAddAcroFormFields={handleAddAcroFormFields}
            />

            <MappingCanvas
              page={currentPageMetrics}
              backdropImageUrl={currentBackdropUrl}
              backdropLoading={currentBackdropLoading}
              items={currentItems}
              bindings={doc.bindings}
              pagination={doc.subtablePagination}
              repeaters={doc.subtableRepeaters ?? []}
              isContinuation={isContinuation}
              pageIndex={effectiveTarget.kind === 'page' ? effectiveTarget.pageIndex : 0}
              continuationInheritsFirstPage={continuationInheritsFirstPage}
              selectedNames={selectedNames}
              zoom={zoom}
              showGrid={showGrid}
              snapEnabled={snapEnabled}
              gridMm={gridMm}
              onSelectNames={(nextNames) => {
                setSelectedNames(nextNames);
                if (nextNames.size > 0 && rightTab !== 'inspector') {
                  setRightTab('inspector');
                }
              }}
              onLiveUpdateItems={(nextItems) => {
                liveReplaceDocument(setSchemasForTarget(doc, effectiveTarget, nextItems));
              }}
              onCommitItems={handleCommitCanvasItems}
              onDropPaletteItem={(payload, point) => handleAddPalettePayload(payload, point)}
              onInitializeContinuation={() => {
                commitDocument(initializeContinuationFromFirstPage(doc));
              }}
              onDraggingChange={(dragging) => {
                isDraggingRef.current = dragging;
              }}
            />

            <InspectorPanel
              activeTab={rightTab}
              onChangeTab={setRightTab}
              document={doc}
              pageMetrics={currentPageMetrics}
              basePdfBytes={effectiveBasePdf}
              hasBasePdf={hasBasePdf}
              hasContinuationPdfField={Boolean(templateApp.continuationPdfFieldCode)}
              continuationPdfName={effectiveContinuationPdfName}
              fields={fields}
              primaryFontName={fontState.primaryFontName}
              currentItems={currentItems}
              selectedNames={selectedNames}
              isContinuation={isContinuation}
              allowAutoPagination={
                pageCount <= 1 &&
                (effectiveTarget.kind === 'continuation' || effectiveTarget.pageIndex === 0)
              }
              continuationInheritsFirstPage={continuationInheritsFirstPage}
              onUpdateItem={handleUpdateSingleItem}
              onLiveUpdateItem={handleLiveUpdateSingleItem}
              onBeginBatchEdit={handleBeginBatchEdit}
              onCommitBatchEdit={handleCommitBatchEdit}
              onRenameItem={handleRenameItem}
              onUpsertBinding={(binding: FieldBinding) => {
                if (continuationInheritsFirstPage) return;
                commitDocument(upsertBindingInDocument(doc, binding));
              }}
              onRemoveBinding={(schemaName) => {
                if (continuationInheritsFirstPage) return;
                commitDocument(removeBindingFromDocument(doc, schemaName));
              }}
              onDeleteSelected={handleDeleteSelected}
              onDuplicateSelected={handleDuplicateSelected}
              onAlignSelected={handleAlignSelected}
              onReorderItem={(schemaName, direction) => {
                if (continuationInheritsFirstPage) return;
                commitDocument(
                  reorderSchemaItemInDocument(doc, effectiveTarget, schemaName, direction)
                );
              }}
              onUpdateDocument={(next) => commitDocument(next)}
              onApplyAiDocument={(next, appliedNames) => {
                commitDocument(next);
                const page0Names = new Set((next.schemas[0] ?? []).map((i) => i.name));
                const selectedOnPage0 = appliedNames.filter((name) => page0Names.has(name));
                setActiveTarget({ kind: 'page', pageIndex: 0 });
                setSelectedNames(new Set(selectedOnPage0));
                setRightTab('inspector');
                if (appliedNames.length > 0) {
                  rbToast.success(`${appliedNames.length} 件の AI 提案をキャンバスへ反映しました`);
                } else {
                  rbToast.success('AI 提案の改ページ設定を反映しました');
                }
              }}
              onSelectContinuationPdf={(file) =>
                setModalState((prev) =>
                  prev.open ? { ...prev, dirty: true, pendingContinuationPdf: file } : prev
                )
              }
              onOpenContinuationPage={() => {
                setActiveTarget({ kind: 'continuation' });
                setSelectedNames(new Set());
              }}
              onResetContinuationToInherit={() => {
                commitDocument({ ...doc, continuationSchemas: [] });
                setSelectedNames(new Set());
              }}
            />
          </div>
        </div>
      </Dialog.Root>

      {/* 未保存破棄の確認ダイアログ */}
      <Dialog.Root open={confirmDiscardOpen} size='sm' onClose={() => setConfirmDiscardOpen(false)}>
        <Dialog.Header closeLabel='キャンセル'>
          <Dialog.Title>未保存の編集内容があります</Dialog.Title>
          <Dialog.Description>
            保存せずにマッピングエディタを閉じると、今回の変更内容は失われます。
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setConfirmDiscardOpen(false)}>
            編集を続ける
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              setConfirmDiscardOpen(false);
              setModalState({ open: false });
            }}
          >
            破棄して閉じる
          </Button>
        </Dialog.Footer>
      </Dialog.Root>

      {/* テスト PDF プレビューダイアログ */}
      <Dialog.Root open={previewPdf !== null} size='lg' onClose={() => setPreviewPdf(null)}>
        <Dialog.Header closeLabel='閉じる'>
          <Dialog.Title>テスト PDF プレビュー（サンプル値差し込み）</Dialog.Title>
          <Dialog.Description>
            アプリのフィールド型に応じたサンプルデータを差し込んで出力結果を確認しています。
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
          <div className='h-(--rb-preview-h) w-full overflow-hidden rounded-control border border-hairline bg-surface-subtle'>
            {previewPdf && (
              <iframe
                title={previewPdf.fileName}
                src={previewPdf.url}
                className='h-full w-full border-0'
              />
            )}
          </div>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setPreviewPdf(null)}>
            閉じる
          </Button>
          {previewPdf && (
            <Button
              variant='primary'
              startIcon={<Download className='h-4 w-4' strokeWidth={1.75} />}
              onClick={() =>
                triggerBrowserDownload(previewPdf.bytes, previewPdf.fileName, 'application/pdf')
              }
            >
              サンプル PDF をダウンロード
            </Button>
          )}
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};

class DesignerModalErrorBoundary extends Component<
  { onClose: () => void; children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[pdf-report] DesignerModal error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <Dialog.Root
          open
          size='sm'
          onClose={() => {
            this.setState({ error: null });
            this.props.onClose();
          }}
        >
          <Dialog.Header closeLabel='閉じる'>
            <Dialog.Title>帳票マッピングエディタを開けませんでした</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            <Alert tone='destructive'>
              {this.state.error.message || '予期しないエラーが発生しました。'}
            </Alert>
          </Dialog.Body>
          <Dialog.Footer>
            <Button
              variant='primary'
              onClick={() => {
                this.setState({ error: null });
                this.props.onClose();
              }}
            >
              閉じる
            </Button>
          </Dialog.Footer>
        </Dialog.Root>
      );
    }
    return this.props.children;
  }
}

export const DesignerModal: FC = () => {
  const isOpen = useAtomValue(isDesignerModalOpenAtom);
  const setModalState = useSetAtom(designerModalAtom);
  if (!isOpen) {
    return null;
  }

  return (
    <DesignerModalErrorBoundary onClose={() => setModalState({ open: false })}>
      <Suspense
        fallback={
          <Dialog.Root
            open
            size='full'
            dismissible={false}
            aria-label='帳票マッピングエディタ読込中'
          >
            <div className='flex h-full w-full items-center justify-center bg-bg'>
              <Loader label='帳票マッピングエディタを読み込んでいます...' />
            </div>
          </Dialog.Root>
        }
      >
        <DesignerModalContent />
      </Suspense>
    </DesignerModalErrorBoundary>
  );
};
