import { type BlankPdf, type Font, isBlankPdf, type Template } from '@pdfme/common';
import { rbToast } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Layers, Save, Sliders, Sparkles, Upload, X } from 'lucide-react';
import { type ChangeEvent, type FC, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { designerModalAtom } from '@/config/states/designer';
import { currentAppFieldsAtom, templateListRefreshCountAtom } from '@/config/states/kintone';
import { commonConfigAtom } from '@/config/states/plugin';
import { summarizeKintoneFields } from '@/lib/ai/mapping-types';
import { GUEST_SPACE_ID } from '@/lib/global';
import { resolvePdfmeFonts } from '@/lib/pdf/font-loader';
import { saveTemplateAsset } from '@/lib/template-repository';
import { type ReportTemplateDocument, toPdfmeTemplate } from '@/schema/report-template';
import { AiPanel } from './ai-panel';
import { BindingsPanel } from './bindings-panel';
import { PaginationPanel } from './pagination-panel';
import { PdfmeCanvas } from './pdfme-canvas';

type RightTab = 'bindings' | 'pagination' | 'ai';

export const DesignerModal: FC = () => {
  const [modalState, setModalState] = useAtom(designerModalAtom);
  const common = useAtomValue(commonConfigAtom);
  const appFields = useAtomValue(currentAppFieldsAtom);
  const setRefreshCount = useSetAtom(templateListRefreshCountAtom);

  const [rightTab, setRightTab] = useState<RightTab>('bindings');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fontState, setFontState] = useState<{
    loading: boolean;
    font: Font | null;
    primaryFontName: string;
    error: string | null;
  }>({ loading: false, font: null, primaryFontName: 'JP-Gothic', error: null });

  const fields = useMemo(() => summarizeKintoneFields(appFields), [appFields]);

  const assetRecordId = modalState.open ? modalState.asset.recordId : null;
  const assetCustomFontBytes = modalState.open ? modalState.asset.customFontBytes : null;
  const assetCustomFontName = modalState.open ? modalState.asset.customFontName : '';

  // モーダルが開いたタイミングで日本語フォント（キャッシュ済みなら即時）をロード
  useEffect(() => {
    if (!assetRecordId) return;
    let cancelled = false;
    setFontState((prev) => ({ ...prev, loading: true, error: null }));

    resolvePdfmeFonts({
      fontConfig: common.fonts,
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
            primaryFontName: 'JP-Gothic',
            error: error instanceof Error ? error.message : String(error),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assetRecordId, assetCustomFontBytes, assetCustomFontName, common.fonts]);

  const handleCanvasTemplateChange = useCallback(
    (nextTemplate: Template) => {
      setModalState((prev) => {
        if (!prev.open) return prev;
        const nextBlankPage = isBlankPdf(nextTemplate.basePdf)
          ? {
              width: (nextTemplate.basePdf as BlankPdf).width,
              height: (nextTemplate.basePdf as BlankPdf).height,
              padding: (nextTemplate.basePdf as BlankPdf).padding,
            }
          : prev.draftDocument.blankPage;
        return {
          ...prev,
          dirty: true,
          draftDocument: {
            ...prev.draftDocument,
            blankPage: nextBlankPage,
            schemas: nextTemplate.schemas as unknown as ReportTemplateDocument['schemas'],
          },
        };
      });
    },
    [setModalState]
  );

  if (!modalState.open) {
    return null;
  }

  const effectiveBasePdf = modalState.pendingBasePdf?.bytes ?? modalState.asset.basePdfBytes;
  const effectiveBasePdfName = modalState.pendingBasePdf?.name ?? modalState.asset.basePdfName;
  const effectiveContinuationPdfName =
    modalState.pendingContinuationPdf?.name ?? modalState.asset.continuationPdfName;

  const pdfmeTemplate = toPdfmeTemplate(modalState.draftDocument, effectiveBasePdf);

  const handleUpdateDocument = (nextDoc: ReportTemplateDocument, bumpCanvasRevision: boolean) => {
    setModalState((prev) => {
      if (!prev.open) return prev;
      return {
        ...prev,
        dirty: true,
        draftDocument: nextDoc,
        templateRevision: bumpCanvasRevision ? prev.templateRevision + 1 : prev.templateRevision,
      };
    });
  };

  const handleBasePdfUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    setModalState((prev) => {
      if (!prev.open) return prev;
      return {
        ...prev,
        dirty: true,
        pendingBasePdf: { name: file.name, bytes },
        templateRevision: prev.templateRevision + 1,
      };
    });
  };

  const handleRequestClose = () => {
    if (
      modalState.dirty &&
      !window.confirm('未保存の編集内容があります。保存せずにデザイナーを閉じますか？')
    ) {
      return;
    }
    setModalState({ open: false });
  };

  const handleSaveToManagementApp = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      // 保存前にキャンバス上から削除された要素の孤立バインディングを整理（続紙スキーマも保持）
      const activeNames = new Set<string>();
      for (const page of modalState.draftDocument.schemas) {
        for (const item of page) {
          if (item.name) activeNames.add(item.name);
        }
      }
      for (const item of modalState.draftDocument.continuationSchemas) {
        if (item.name) activeNames.add(item.name);
      }
      const cleanedDocument: ReportTemplateDocument = {
        ...modalState.draftDocument,
        bindings: modalState.draftDocument.bindings.filter((b) => activeNames.has(b.schemaName)),
      };

      await saveTemplateAsset({
        templateApp: common.templateApp,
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

  const tabButtonStyle = (active: boolean): React.CSSProperties => ({
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    padding: '9px 6px',
    border: 'none',
    borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
    backgroundColor: active ? '#eff6ff' : 'transparent',
    color: active ? '#1d4ed8' : '#4b5563',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  });

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        backgroundColor: '#f3f4f6',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* ヘッダーツールバー */}
      <header
        style={{
          height: 54,
          padding: '0 16px',
          backgroundColor: '#111827',
          color: '#f9fafb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <strong style={{ fontSize: 15, whiteSpace: 'nowrap' }}>
            帳票デザイナー: {modalState.asset.name} (#{modalState.asset.recordId})
          </strong>
          <span
            style={{ fontSize: 12, color: '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            {effectiveBasePdfName ? `下敷きPDF: ${effectiveBasePdfName}` : '白紙ベース (A4)'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {common.templateApp.basePdfFieldCode && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 6,
                backgroundColor: '#374151',
                color: '#f9fafb',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Upload size={14} /> ベースPDF差し替え
              <input
                type='file'
                accept='application/pdf'
                style={{ display: 'none' }}
                onChange={handleBasePdfUpload}
              />
            </label>
          )}

          <button
            type='button'
            onClick={() => setRightTab('ai')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 6,
              border: 'none',
              backgroundColor: '#7c3aed',
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Sparkles size={14} /> AIマッピング
          </button>

          <button
            type='button'
            disabled={saving}
            onClick={handleSaveToManagementApp}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 14px',
              borderRadius: 6,
              border: 'none',
              backgroundColor: saving ? '#6b7280' : '#2563eb',
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              cursor: saving ? 'wait' : 'pointer',
            }}
          >
            <Save size={14} /> {saving ? '保存中...' : '管理アプリへ保存'}
          </button>

          <button
            type='button'
            onClick={handleRequestClose}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 6,
              borderRadius: 6,
              border: '1px solid #4b5563',
              backgroundColor: 'transparent',
              color: '#e5e7eb',
              cursor: 'pointer',
            }}
            aria-label='閉じる'
          >
            <X size={16} />
          </button>
        </div>
      </header>

      {/* 保存エラーバナー（全画面オーバーレイ上で確実に視認できるように表示） */}
      {saveError && (
        <div
          role='alert'
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 16px',
            backgroundColor: '#fef2f2',
            borderBottom: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: 13,
            flexShrink: 0,
          }}
        >
          <span>{saveError}</span>
          <button
            type='button'
            onClick={() => setSaveError(null)}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#991b1b',
              cursor: 'pointer',
              padding: 4,
              display: 'inline-flex',
            }}
            aria-label='エラーを閉じる'
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* メイン領域（左: pdfme Designer / 右: バインディング・改ページ・AI パネル） */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: 1, minWidth: 0, position: 'relative', backgroundColor: '#e5e7eb' }}>
          {fontState.loading ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#374151',
                fontSize: 14,
              }}
            >
              日本語フォントを読み込み中（初回のみダウンロードしキャッシュします）...
            </div>
          ) : fontState.error ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                color: '#991b1b',
                fontSize: 13,
              }}
            >
              フォントの読み込みに失敗しました: {fontState.error}
            </div>
          ) : fontState.font ? (
            <PdfmeCanvas
              template={pdfmeTemplate}
              font={fontState.font}
              revision={modalState.templateRevision}
              onChangeTemplate={handleCanvasTemplateChange}
            />
          ) : null}
        </div>

        <aside
          style={{
            width: 360,
            flexShrink: 0,
            backgroundColor: '#fff',
            borderLeft: '1px solid #d1d5db',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', flexShrink: 0 }}>
            <button
              type='button'
              style={tabButtonStyle(rightTab === 'bindings')}
              onClick={() => setRightTab('bindings')}
            >
              <Sliders size={14} /> 項目紐付け
            </button>
            <button
              type='button'
              style={tabButtonStyle(rightTab === 'pagination')}
              onClick={() => setRightTab('pagination')}
            >
              <Layers size={14} /> 改ページ
            </button>
            <button
              type='button'
              style={tabButtonStyle(rightTab === 'ai')}
              onClick={() => setRightTab('ai')}
            >
              <Sparkles size={14} /> AI補助
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
            {rightTab === 'bindings' && (
              <BindingsPanel
                document={modalState.draftDocument}
                fields={fields}
                primaryFontName={fontState.primaryFontName}
                onUpdateDocument={handleUpdateDocument}
              />
            )}
            {rightTab === 'pagination' && (
              <PaginationPanel
                document={modalState.draftDocument}
                fields={fields}
                hasContinuationPdfField={Boolean(common.templateApp.continuationPdfFieldCode)}
                continuationPdfName={effectiveContinuationPdfName}
                onUpdateDocument={(next) => handleUpdateDocument(next, false)}
                onSelectContinuationPdf={(file) =>
                  setModalState((prev) =>
                    prev.open ? { ...prev, dirty: true, pendingContinuationPdf: file } : prev
                  )
                }
              />
            )}
            {rightTab === 'ai' && (
              <AiPanel
                document={modalState.draftDocument}
                basePdfBytes={effectiveBasePdf}
                fields={fields}
                primaryFontName={fontState.primaryFontName}
                onApplyDocument={(next) => handleUpdateDocument(next, true)}
              />
            )}
          </div>
        </aside>
      </div>
    </div>,
    document.body
  );
};
