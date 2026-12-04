import { getRecord, updateRecord, uploadFile } from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { toast } from '@repo/ui/web-components';
import { Provider, useAtomValue } from 'jotai';
import { Eye, Loader2, PenTool, RotateCcw, X } from 'lucide-react';
import { type FC, useCallback, useId, useRef, useState } from 'react';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { t } from '@/lib/i18n';
import { canvasToBlobWithFallback, FORMAT_LABEL_MAP } from '@/lib/image';
import { buildAttachmentUpdatePayload, extractRecordRevision } from '@/lib/kintone-signature';
import {
  buildSignatureFileName,
  createExportCanvas,
  type SignatureStroke,
} from '@/lib/signature-stroke';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  applyClear,
  applyRedo,
  applyStrokeComplete,
  applyUndo,
  INITIAL_PAD_DRAW_STATE,
  loadingExistingAtom,
  padStatesAtom,
  pendingSignaturesAtom,
  removePendingSignature,
  savedSignaturesAtom,
  sessionContextAtom,
  setPendingSignature,
  setSavedSignature,
  updatePadDrawState,
} from '../state';
import SignatureCanvas, { type CanvasSize } from './signature-canvas';
import SignaturePreviewPanel, { type DraftPreview } from './signature-preview-panel';
import { PendingSignatureCard, SavedSignatureCard } from './signature-status-card';
import SignatureToolbar from './signature-toolbar';

type SignaturePadInnerProps = {
  condition: PluginCondition;
};

const safeRevoke = (url: string | null | undefined): void => {
  if (!url) {
    return;
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
};

const isRevisionConflictError = (error: unknown): boolean => {
  if (!error) {
    return false;
  }
  const message = error instanceof Error ? error.message : String(error);
  const code =
    typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : '';
  return code === 'GAIA_CO02' || /GAIA_CO02|revision|409/i.test(message);
};

const SignaturePadInner: FC<SignaturePadInnerProps> = ({ condition }) => {
  const session = useAtomValue(sessionContextAtom);
  const padStates = useAtomValue(padStatesAtom);
  const pendingMap = useAtomValue(pendingSignaturesAtom);
  const savedMap = useAtomValue(savedSignaturesAtom);
  const loadingMap = useAtomValue(loadingExistingAtom);

  const padState = padStates[condition.id] ?? INITIAL_PAD_DRAW_STATE;
  const { strokes, redoStack, isRedrawing } = padState;
  const pendingSignature = pendingMap[condition.id] ?? null;
  const savedSignature = savedMap[condition.id] ?? null;
  const isLoadingExisting = Boolean(loadingMap[condition.id]);

  const [penColor, setPenColor] = useState<string>(condition.defaultPenColor);
  const [penWidth, setPenWidth] = useState<number>(condition.defaultPenWidth);
  const [draftPreview, setDraftPreview] = useState<DraftPreview | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const inlineSizeRef = useRef<CanvasSize>({ width: 480, height: condition.canvasHeight });
  const modalSizeRef = useRef<CanvasSize | null>(null);
  const draftPreviewRef = useRef<DraftPreview | null>(null);
  draftPreviewRef.current = draftPreview;

  const modalDialogRef = useRef<HTMLDialogElement | null>(null);
  const modalTitleId = useId();

  const isDetailMode = session?.mode === 'detail';
  const title = condition.memo.trim() || t('desktop.pad.defaultTitle');
  const placeholder = condition.placeholderText.trim() || t('desktop.pad.defaultPlaceholder');
  const effectiveBackground = condition.imageFormat === 'jpeg' ? 'white' : condition.backgroundMode;

  // ルートアンマウント時に未確定プレビューの ObjectURL を確実に解放
  const rootCleanupRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) {
      return;
    }
    return () => {
      safeRevoke(draftPreviewRef.current?.previewUrl);
      draftPreviewRef.current = null;
    };
  }, []);

  const clearDraftPreview = useCallback((revoke: boolean) => {
    setDraftPreview((prev) => {
      if (prev && revoke) {
        safeRevoke(prev.previewUrl);
      }
      return null;
    });
  }, []);

  const handleStrokeComplete = useCallback(
    (stroke: SignatureStroke) => {
      updatePadDrawState(condition.id, (prev) => applyStrokeComplete(prev, stroke));
    },
    [condition.id]
  );

  const handleUndo = useCallback(() => {
    updatePadDrawState(condition.id, applyUndo);
  }, [condition.id]);

  const handleRedo = useCallback(() => {
    updatePadDrawState(condition.id, applyRedo);
  }, [condition.id]);

  const handleClear = useCallback(() => {
    updatePadDrawState(condition.id, applyClear);
  }, [condition.id]);

  const handleInlineSizeChange = useCallback((size: CanvasSize) => {
    if (size.width > 0 && size.height > 0) {
      inlineSizeRef.current = size;
    }
  }, []);

  const handleModalSizeChange = useCallback((size: CanvasSize) => {
    if (size.width > 0 && size.height > 0) {
      modalSizeRef.current = size;
    }
  }, []);

  const openExpandedModal = useCallback(() => {
    const dialogEl = modalDialogRef.current;
    if (!dialogEl || dialogEl.open) {
      return;
    }
    setIsExpanded(true);
    dialogEl.showModal();
  }, []);

  const closeExpandedModal = useCallback(() => {
    const dialogEl = modalDialogRef.current;
    if (dialogEl?.open) {
      dialogEl.close();
    }
    setIsExpanded(false);
  }, []);

  const handleGeneratePreview = useCallback(
    async (fromModal: boolean) => {
      if (strokes.length === 0) {
        toast.warning(t('desktop.toast.emptySignature'));
        return;
      }

      const expectedGeneration = session?.generation;
      setIsGenerating(true);
      try {
        const exportSize =
          fromModal && modalSizeRef.current ? modalSizeRef.current : inlineSizeRef.current;

        const exportCanvas = createExportCanvas({
          strokes,
          cssWidth: exportSize.width,
          cssHeight: exportSize.height,
          backgroundMode: effectiveBackground,
          imageFormat: condition.imageFormat,
        });

        const encoded = await canvasToBlobWithFallback(
          exportCanvas,
          condition.imageFormat,
          condition.imageQuality
        );

        // 非同期変換中に画面遷移・アンマウントされた場合は ObjectURL を生成せず終了
        if (
          expectedGeneration !== undefined &&
          store.get(sessionContextAtom)?.generation !== expectedGeneration
        ) {
          return;
        }

        const fileName = buildSignatureFileName(condition.fileNamePrefix, encoded.extension);
        const previewUrl = URL.createObjectURL(encoded.blob);

        if (encoded.fellBack) {
          toast.info(t('desktop.toast.fallback'));
        }

        setDraftPreview((prev) => {
          if (prev) {
            safeRevoke(prev.previewUrl);
          }
          return {
            blob: encoded.blob,
            previewUrl,
            fileName,
            actualFormat: encoded.actualFormat,
            requestedFormat: encoded.requestedFormat,
            fellBack: encoded.fellBack,
            width: exportCanvas.width,
            height: exportCanvas.height,
            byteSize: encoded.blob.size,
          };
        });
      } catch (error) {
        console.error('[signature] Failed to generate signature preview:', error);
        if (
          expectedGeneration === undefined ||
          store.get(sessionContextAtom)?.generation === expectedGeneration
        ) {
          toast.error(t('desktop.toast.saveFailed'));
        }
      } finally {
        if (
          expectedGeneration === undefined ||
          store.get(sessionContextAtom)?.generation === expectedGeneration
        ) {
          setIsGenerating(false);
        }
      }
    },
    [
      strokes,
      session?.generation,
      effectiveBackground,
      condition.imageFormat,
      condition.imageQuality,
      condition.fileNamePrefix,
    ]
  );

  const handleCommitSignature = useCallback(async () => {
    if (!draftPreview || !session || isSubmitting) {
      return;
    }

    const expectedGeneration = session.generation;
    const isSessionActive = () => store.get(sessionContextAtom)?.generation === expectedGeneration;

    // 作成・編集画面: メモリキューへ確定し、レコード保存成功時にアップロード＆反映
    if (!isDetailMode) {
      const confirmedUrl = draftPreview.previewUrl;
      setPendingSignature(condition.id, {
        conditionId: condition.id,
        targetFileFieldCode: condition.targetFileFieldCode,
        saveMode: condition.saveMode,
        blob: draftPreview.blob,
        fileName: draftPreview.fileName,
        previewUrl: confirmedUrl,
        actualFormat: draftPreview.actualFormat,
        requestedFormat: draftPreview.requestedFormat,
        fellBack: draftPreview.fellBack,
        width: draftPreview.width,
        height: draftPreview.height,
        byteSize: draftPreview.byteSize,
      });
      // 所有権を pendingSignaturesAtom へ移譲するため revoke しない
      clearDraftPreview(false);
      updatePadDrawState(condition.id, () => INITIAL_PAD_DRAW_STATE);
      closeExpandedModal();
      toast.success(t('desktop.toast.confirmed'));
      return;
    }

    // 詳細画面: 即座に uploadFile + getRecord + updateRecord（revision 付き）で保存
    if (!session.recordId) {
      toast.error(t('desktop.toast.saveFailed'));
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadResponse = await uploadFile({
        file: {
          name: draftPreview.fileName,
          data: draftPreview.blob,
        },
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });

      if (!uploadResponse?.fileKey) {
        throw new Error('uploadFile did not return a valid fileKey');
      }

      if (!isSessionActive()) {
        return;
      }

      const latestRecord = await getRecord({
        app: session.appId,
        id: session.recordId,
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });

      if (!isSessionActive()) {
        return;
      }

      const payload = buildAttachmentUpdatePayload({
        currentRecord: latestRecord,
        uploads: [
          {
            fieldCode: condition.targetFileFieldCode,
            saveMode: condition.saveMode,
            file: {
              fileKey: uploadResponse.fileKey,
              name: draftPreview.fileName,
              contentType: draftPreview.blob.type,
              size: String(draftPreview.byteSize),
            },
          },
        ],
      });

      if (!payload[condition.targetFileFieldCode]) {
        toast.error(t('desktop.toast.fieldNotFound'));
        return;
      }

      const revision = extractRecordRevision(latestRecord);
      await updateRecord({
        app: session.appId,
        id: session.recordId,
        record: payload,
        ...(revision !== undefined ? { revision } : {}),
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });

      if (!isSessionActive()) {
        return;
      }

      const savedUrl = draftPreview.previewUrl;
      setSavedSignature(condition.id, {
        previewUrl: savedUrl,
        fileName: draftPreview.fileName,
        actualFormat: draftPreview.actualFormat,
        byteSize: draftPreview.byteSize,
        source: 'just-saved',
      });

      // 所有権を savedSignaturesAtom へ移譲するため revoke しない
      clearDraftPreview(false);
      updatePadDrawState(condition.id, () => INITIAL_PAD_DRAW_STATE);
      closeExpandedModal();
      toast.success(t('desktop.toast.savedDetail'));
    } catch (error) {
      console.error('[signature] Failed to save signature to record:', error);
      if (isSessionActive()) {
        toast.error(
          isRevisionConflictError(error)
            ? t('desktop.toast.conflictError')
            : t('desktop.toast.saveFailed')
        );
      }
    } finally {
      if (isSessionActive()) {
        setIsSubmitting(false);
      }
    }
  }, [
    draftPreview,
    session,
    isSubmitting,
    isDetailMode,
    condition.id,
    condition.targetFileFieldCode,
    condition.saveMode,
    clearDraftPreview,
    closeExpandedModal,
  ]);

  const handleStartRedraw = useCallback(() => {
    clearDraftPreview(true);
    updatePadDrawState(condition.id, (prev) => ({
      ...prev,
      strokes: [],
      redoStack: [],
      isRedrawing: true,
    }));
  }, [clearDraftPreview, condition.id]);

  const handleReturnToConfirmed = useCallback(() => {
    clearDraftPreview(true);
    updatePadDrawState(condition.id, () => INITIAL_PAD_DRAW_STATE);
    closeExpandedModal();
  }, [clearDraftPreview, condition.id, closeExpandedModal]);

  const handleCancelPending = useCallback(() => {
    removePendingSignature(condition.id);
    updatePadDrawState(condition.id, () => INITIAL_PAD_DRAW_STATE);
    toast.info(t('desktop.toast.canceled'));
  }, [condition.id]);

  // インラインキャンバスの実測アスペクト比をクランプせずそのまま引き継ぎ、拡大時の歪みを防止
  const inlineAspectRatio =
    inlineSizeRef.current.width > 0 && inlineSizeRef.current.height > 0
      ? inlineSizeRef.current.width / inlineSizeRef.current.height
      : 480 / condition.canvasHeight;

  const canReturnToPrevious =
    isRedrawing &&
    ((!isDetailMode && Boolean(pendingSignature)) || (isDetailMode && Boolean(savedSignature)));

  const renderDrawPanel = (inModal: boolean) => (
    <div>
      <SignatureToolbar
        penColor={penColor}
        penWidth={penWidth}
        canUndo={strokes.length > 0}
        canRedo={redoStack.length > 0}
        canClear={strokes.length > 0}
        showExpandButton={!inModal}
        onPenColorChange={setPenColor}
        onPenWidthChange={setPenWidth}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
        onExpand={openExpandedModal}
      />

      <div className='p-3'>
        <SignatureCanvas
          conditionId={condition.id}
          penColor={penColor}
          penWidth={penWidth}
          backgroundMode={effectiveBackground}
          placeholderText={placeholder}
          height={inModal ? undefined : condition.canvasHeight}
          aspectRatio={inModal ? inlineAspectRatio : undefined}
          maxHeightCss={inModal ? '55dvh' : undefined}
          ariaLabel={title}
          onStrokeComplete={handleStrokeComplete}
          onSizeChange={inModal ? handleModalSizeChange : handleInlineSizeChange}
        />
      </div>

      <div className='flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3 py-2.5'>
        <div className='flex items-center gap-2 text-xs text-slate-500'>
          <span className='rounded bg-slate-200/80 px-2 py-0.5 font-semibold text-slate-700'>
            {FORMAT_LABEL_MAP[condition.imageFormat]}
          </span>
          {strokes.length > 0 && (
            <span>
              {strokes.length} {t('desktop.pad.strokeCount')}
            </span>
          )}
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          {canReturnToPrevious && (
            <button
              type='button'
              onClick={handleReturnToConfirmed}
              className='inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100'
            >
              <RotateCcw className='h-3.5 w-3.5' />
              <span>{t('desktop.pad.keepPreviousConfirmed')}</span>
            </button>
          )}

          <button
            type='button'
            onClick={() => handleGeneratePreview(inModal)}
            disabled={strokes.length === 0 || isGenerating}
            className='inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500'
          >
            {isGenerating ? (
              <>
                <Loader2 className='h-4 w-4 animate-spin' />
                <span>{t('desktop.pad.generating')}</span>
              </>
            ) : (
              <>
                <Eye className='h-4 w-4' />
                <span>{t('desktop.pad.previewButton')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const showPendingCard = !isDetailMode && Boolean(pendingSignature) && !isRedrawing;
  const showSavedCard = isDetailMode && Boolean(savedSignature) && !isRedrawing;

  return (
    <div ref={rootCleanupRef} className='w-full max-w-2xl font-sans text-slate-900'>
      <div className='overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs'>
        <div className='flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5'>
          <div className='flex items-center gap-2 text-sm font-semibold text-slate-800'>
            <PenTool className='h-4 w-4 text-blue-600' />
            <span>{title}</span>
          </div>
          <span className='text-xs text-slate-500'>{condition.targetFileFieldCode}</span>
        </div>

        {isDetailMode && isLoadingExisting && !savedSignature ? (
          <div
            className='flex items-center justify-center gap-2 p-8 text-sm text-slate-500'
            style={{ minHeight: `${condition.canvasHeight}px` }}
          >
            <Loader2 className='h-5 w-5 animate-spin text-blue-600' />
            <span>{t('desktop.pad.loadingExisting')}</span>
          </div>
        ) : showPendingCard && pendingSignature ? (
          <PendingSignatureCard
            signature={pendingSignature}
            effectiveBackground={effectiveBackground}
            onCancel={handleCancelPending}
            onRedraw={handleStartRedraw}
          />
        ) : showSavedCard && savedSignature ? (
          <SavedSignatureCard signature={savedSignature} onNewSignature={handleStartRedraw} />
        ) : draftPreview ? (
          <SignaturePreviewPanel
            preview={draftPreview}
            effectiveBackground={effectiveBackground}
            isDetailMode={isDetailMode}
            isSubmitting={isSubmitting}
            onBackToDraw={() => clearDraftPreview(true)}
            onCommit={handleCommitSignature}
          />
        ) : (
          renderDrawPanel(false)
        )}
      </div>

      {/* 拡大署名モーダル（ネイティブ <dialog> + showModal()） */}
      <dialog
        ref={modalDialogRef}
        aria-labelledby={modalTitleId}
        onClose={() => setIsExpanded(false)}
        className='m-auto max-h-[92dvh] w-[min(96vw,840px)] max-w-none overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl'
      >
        {isExpanded && (
          <div className='flex flex-col'>
            <div className='flex items-center justify-between border-b border-slate-200 px-4 py-3'>
              <h1
                id={modalTitleId}
                className='flex items-center gap-2 text-base font-semibold text-slate-900'
              >
                <PenTool className='h-4 w-4 text-blue-600' />
                <span>{title}</span>
              </h1>
              <button
                type='button'
                onClick={closeExpandedModal}
                aria-label={t('desktop.pad.closeModal')}
                className='inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700'
              >
                <X className='h-5 w-5' />
              </button>
            </div>
            {draftPreview ? (
              <SignaturePreviewPanel
                preview={draftPreview}
                effectiveBackground={effectiveBackground}
                isDetailMode={isDetailMode}
                isSubmitting={isSubmitting}
                onBackToDraw={() => clearDraftPreview(true)}
                onCommit={handleCommitSignature}
              />
            ) : (
              renderDrawPanel(true)
            )}
          </div>
        )}
      </dialog>
    </div>
  );
};

export const SignaturePadApp: FC<{ condition: PluginCondition }> = ({ condition }) => (
  <Provider store={store}>
    <SignaturePadInner condition={condition} />
  </Provider>
);

export default SignaturePadApp;
