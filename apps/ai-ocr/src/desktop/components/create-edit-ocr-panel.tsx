import { Badge, Button, Card, Inline, rbToast } from '@repo/design-system';
import { Paperclip, ScanText, Upload, X } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { MAX_SOURCE_FILE_MB, OCR_FILE_ACCEPT } from '@/lib/ocr/file-processor';
import { runAiOcr } from '@/lib/ocr/runner';
import { applyPlanToFormRecord, type OcrApplyPlan } from '@/lib/ocr/value-normalizer';
import { resolveConditionLabel } from '@/lib/plugin';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import {
  getAppFormFieldsCached,
  readFormRecord,
  setPendingAutoAttachment,
  writeFormRecord,
} from '../kintone-helpers';
import { OcrPreviewDialog } from './ocr-preview-dialog';

type CreateEditOcrPanelProps = {
  common: PluginCommonConfig;
  condition: PluginCondition;
  appId: string;
  eventType: string;
  variant: 'header' | 'space' | 'floating';
  mobile?: boolean;
};

type PendingPreviewState = {
  plan: OcrApplyPlan;
  sourceFile: File;
};

export function CreateEditOcrPanel({
  common,
  condition,
  appId,
  eventType,
  variant,
  mobile = false,
}: CreateEditOcrPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewState, setPreviewState] = useState<PendingPreviewState | null>(null);
  const [queuedFileName, setQueuedFileName] = useState<string | null>(null);

  const label = resolveConditionLabel(condition, t('desktop.common.defaultLabel'));

  const applySelection = (
    plan: OcrApplyPlan,
    sourceFile: File,
    selectedFields: Set<string>,
    selectedTables: Set<string>
  ) => {
    const currentRecord = readFormRecord(eventType);
    if (!currentRecord) {
      rbToast.error(t('desktop.error.unknown'));
      return;
    }

    const { appliedCount } = applyPlanToFormRecord({
      record: currentRecord,
      plan,
      selectedFieldCodes: selectedFields,
      selectedTableCodes: selectedTables,
      condition,
    });

    if (appliedCount === 0) {
      const skipped = plan.fields.length + plan.subtables.length;
      if (skipped > 0) {
        rbToast.info(t('desktop.applied.skippedExisting', String(skipped)));
      } else {
        rbToast.info(t('desktop.applied.empty'));
      }
      setPreviewState(null);
      return;
    }

    if (writeFormRecord(eventType, currentRecord)) {
      if (condition.autoAttachFieldCode.trim()) {
        setPendingAutoAttachment(condition.id, condition.autoAttachFieldCode, sourceFile);
        setQueuedFileName(sourceFile.name);
      }
      rbToast.success(t('desktop.applied.success', String(appliedCount)));
    } else {
      rbToast.error(t('desktop.error.unknown'));
    }
    setPreviewState(null);
  };

  const handleFile = async (file: File) => {
    if (busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    try {
      const [formFields, currentRecord] = await Promise.all([
        getAppFormFieldsCached(appId),
        Promise.resolve(readFormRecord(eventType)),
      ]);

      const result = await runAiOcr({
        common,
        condition,
        blob: file,
        fileName: file.name,
        contentType: file.type,
        formFields,
        record: currentRecord ?? undefined,
        pluginId: PLUGIN_ID,
        signal: controller.signal,
      });

      if (!result.ok) {
        if ('fileError' in result) {
          if (result.fileError === 'too-large') {
            rbToast.error(t('desktop.error.fileTooLarge', String(MAX_SOURCE_FILE_MB)));
          } else if (result.fileError === 'payload-too-large') {
            rbToast.error(t('desktop.error.file-too-large'));
          } else {
            rbToast.error(t('desktop.error.unsupportedFileType'));
          }
        } else if (result.error.kind !== 'aborted') {
          const base = t(`desktop.error.${result.error.kind}`);
          rbToast.error(result.error.detail ? `${base} (${result.error.detail})` : base);
        } else {
          rbToast.info(t('desktop.error.aborted'));
        }
        return;
      }

      const { plan } = result;
      if (plan.fields.length === 0 && plan.subtables.length === 0) {
        rbToast.warning(t('desktop.applied.empty'));
        return;
      }

      if (condition.requireConfirmation) {
        setPreviewState({ plan, sourceFile: file });
      } else {
        const defaultFields = new Set(
          plan.fields.filter((f) => f.defaultSelected).map((f) => f.code)
        );
        const defaultTables = new Set(
          plan.subtables.filter((st) => st.defaultSelected).map((st) => st.code)
        );
        applySelection(plan, file, defaultFields, defaultTables);
      }
    } catch {
      rbToast.error(t('desktop.error.unknown'));
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const openFilePicker = () => {
    if (busy) return;
    const input = inputRef.current;
    if (!input) return;
    input.value = '';
    input.click();
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    if (!busy && !dragging) {
      setDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const fileInput = (
    <input
      ref={inputRef}
      type='file'
      accept={OCR_FILE_ACCEPT}
      className='sr-only'
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) {
          void handleFile(file);
        }
      }}
    />
  );

  if (variant === 'header' || variant === 'floating') {
    const isFloating = variant === 'floating';
    return (
      <>
        {fileInput}
        <section
          aria-label={label}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`inline-flex items-center gap-1.5 rounded-control transition-colors ${
            dragging ? 'bg-primary/10 ring-2 ring-primary' : ''
          } ${mobile ? 'w-full' : ''}`}
        >
          <Button
            variant={isFloating ? 'primary' : 'outline'}
            size={mobile ? 'md' : 'sm'}
            loading={busy}
            startIcon={<ScanText className='size-4' strokeWidth={1.75} />}
            onClick={openFilePicker}
          >
            {busy ? t('desktop.dropzone.running') : label}
          </Button>
          {busy && (
            <Button
              variant='ghost'
              size='sm'
              startIcon={<X className='size-3.5' strokeWidth={1.75} />}
              onClick={handleCancel}
            >
              {t('desktop.dropzone.cancel')}
            </Button>
          )}
          {queuedFileName && condition.autoAttachFieldCode && !busy && (
            <Badge tone='primary'>
              <Paperclip className='mr-1 inline size-3' strokeWidth={1.75} />
              {queuedFileName}
            </Badge>
          )}
        </section>
        <OcrPreviewDialog
          open={previewState !== null}
          plan={previewState?.plan ?? null}
          condition={condition}
          onClose={() => setPreviewState(null)}
          onConfirm={(fields, tables) => {
            if (previewState) {
              applySelection(previewState.plan, previewState.sourceFile, fields, tables);
            }
          }}
        />
      </>
    );
  }

  return (
    <>
      {fileInput}
      <Card padding='md' elevation={1}>
        <section
          aria-label={label}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-control border-2 border-dashed p-4 transition-colors ${
            dragging ? 'border-primary bg-primary/5' : 'border-border bg-surface-subtle'
          }`}
        >
          <div className='flex flex-col items-center gap-2'>
            <Inline gap='xs' align='center'>
              <ScanText className='size-5 text-primary' strokeWidth={1.75} />
              <span className='text-sm font-medium text-fg'>{label}</span>
            </Inline>
            <p className='m-0 text-center text-xs text-fg-muted'>
              {t('desktop.dropzone.title')}
              <br />
              {t('desktop.dropzone.subtitle')}
            </p>
            <div className='flex flex-wrap items-center justify-center gap-2'>
              <Button
                variant='primary'
                size='sm'
                loading={busy}
                startIcon={<Upload className='size-4' strokeWidth={1.75} />}
                onClick={openFilePicker}
              >
                {busy ? t('desktop.dropzone.running') : t('desktop.dropzone.selectFile')}
              </Button>
              {busy && (
                <Button
                  variant='outline'
                  size='sm'
                  startIcon={<X className='size-3.5' strokeWidth={1.75} />}
                  onClick={handleCancel}
                >
                  {t('desktop.dropzone.cancel')}
                </Button>
              )}
            </div>
            {queuedFileName && condition.autoAttachFieldCode && (
              <div className='text-2xs text-fg-muted'>
                <Paperclip className='mr-1 inline size-3' strokeWidth={1.75} />
                {t('desktop.dropzone.pendingAttach', condition.autoAttachFieldCode, queuedFileName)}
              </div>
            )}
          </div>
        </section>
      </Card>
      <OcrPreviewDialog
        open={previewState !== null}
        plan={previewState?.plan ?? null}
        condition={condition}
        onClose={() => setPreviewState(null)}
        onConfirm={(fields, tables) => {
          if (previewState) {
            applySelection(previewState.plan, previewState.sourceFile, fields, tables);
          }
        }}
      />
    </>
  );
}
