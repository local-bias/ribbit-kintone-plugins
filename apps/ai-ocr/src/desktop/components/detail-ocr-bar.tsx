import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Badge,
  Button,
  Card,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  Inline,
  rbToast,
  Stack,
} from '@repo/design-system';
import { FileText, ScanText, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { MAX_SOURCE_FILE_MB } from '@/lib/ocr/file-processor';
import { runAiOcr } from '@/lib/ocr/runner';
import { buildRestUpdatePayload, type OcrApplyPlan } from '@/lib/ocr/value-normalizer';
import { resolveConditionLabel } from '@/lib/plugin';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import {
  collectOcrAttachments,
  downloadKintoneAttachment,
  getAppFormFieldsCached,
  type RecordAttachmentItem,
  updateKintoneRecordFields,
} from '../kintone-helpers';
import { OcrPreviewDialog } from './ocr-preview-dialog';

type DetailOcrBarProps = {
  common: PluginCommonConfig;
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
  appId: string;
  recordId: string;
  mobile?: boolean;
};

const formatBytes = (sizeStr: string): string => {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function DetailOcrBar({
  common,
  condition,
  record,
  appId,
  recordId,
  mobile = false,
}: DetailOcrBarProps) {
  const abortRef = useRef<AbortController | null>(null);

  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [pickerFiles, setPickerFiles] = useState<RecordAttachmentItem[] | null>(null);
  const [previewPlan, setPreviewPlan] = useState<OcrApplyPlan | null>(null);

  const label = resolveConditionLabel(condition, t('desktop.detail.button'));

  const commitUpdate = async (
    plan: OcrApplyPlan,
    selectedFields: Set<string>,
    selectedTables: Set<string>
  ) => {
    const { payload, appliedCount } = buildRestUpdatePayload({
      record,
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
      setPreviewPlan(null);
      return;
    }

    setApplying(true);
    try {
      await updateKintoneRecordFields({ appId, recordId, payload });
      rbToast.success(t('desktop.detail.updated', String(appliedCount)));
      setPreviewPlan(null);
      setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch {
      rbToast.error(t('desktop.error.unknown'));
    } finally {
      setApplying(false);
    }
  };

  const runForAttachment = async (item: RecordAttachmentItem) => {
    setPickerFiles(null);
    if (busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    try {
      const [formFields, blob] = await Promise.all([
        getAppFormFieldsCached(appId),
        downloadKintoneAttachment(item.fileKey),
      ]);

      const result = await runAiOcr({
        common,
        condition,
        blob,
        fileName: item.name,
        contentType: item.contentType,
        formFields,
        record,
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
        setPreviewPlan(plan);
      } else {
        const defaultFields = new Set(
          plan.fields.filter((f) => f.defaultSelected).map((f) => f.code)
        );
        const defaultTables = new Set(
          plan.subtables.filter((st) => st.defaultSelected).map((st) => st.code)
        );
        await commitUpdate(plan, defaultFields, defaultTables);
      }
    } catch {
      rbToast.error(t('desktop.error.unknown'));
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const handleTrigger = () => {
    if (busy || applying) return;
    const files = collectOcrAttachments(record, condition.detailSourceFieldCode);
    if (files.length === 0) {
      rbToast.warning(t('desktop.detail.noFiles'));
      return;
    }
    if (files.length === 1 && files[0]) {
      void runForAttachment(files[0]);
      return;
    }
    setPickerFiles(files);
  };

  return (
    <>
      <Inline gap='xs' align='center'>
        <Button
          variant='outline'
          size={mobile ? 'md' : 'sm'}
          loading={busy || applying}
          startIcon={<ScanText className='size-4' strokeWidth={1.75} />}
          onClick={handleTrigger}
        >
          {applying ? t('desktop.detail.updating') : busy ? t('desktop.dropzone.running') : label}
        </Button>
        {busy && (
          <Button
            variant='ghost'
            size='sm'
            startIcon={<X className='size-3.5' strokeWidth={1.75} />}
            onClick={() => abortRef.current?.abort()}
          >
            {t('desktop.dropzone.cancel')}
          </Button>
        )}
      </Inline>

      <DialogRoot open={pickerFiles !== null} onClose={() => setPickerFiles(null)} size='md'>
        <DialogHeader closeLabel={t('desktop.common.close')}>
          <DialogTitle>{t('desktop.detail.selectFileTitle')}</DialogTitle>
          <DialogDescription>{t('desktop.detail.selectFileDescription')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Stack gap='sm'>
            {(pickerFiles ?? []).map((item) => (
              <Card key={`${item.fieldCode}-${item.fileKey}`} padding='sm'>
                <div className='flex items-center justify-between gap-3'>
                  <div className='flex min-w-0 items-center gap-2'>
                    <FileText className='size-4 shrink-0 text-primary' strokeWidth={1.75} />
                    <div className='min-w-0'>
                      <div className='truncate text-sm font-medium text-fg'>{item.name}</div>
                      <Inline gap='xs' align='center'>
                        <Badge tone='neutral'>{item.fieldCode}</Badge>
                        {formatBytes(item.size) && (
                          <span className='text-2xs text-fg-subtle'>{formatBytes(item.size)}</span>
                        )}
                      </Inline>
                    </div>
                  </div>
                  <Button variant='primary' size='sm' onClick={() => void runForAttachment(item)}>
                    {t('desktop.common.run')}
                  </Button>
                </div>
              </Card>
            ))}
          </Stack>
        </DialogBody>
        <DialogFooter>
          <Button variant='outline' onClick={() => setPickerFiles(null)}>
            {t('desktop.common.cancel')}
          </Button>
        </DialogFooter>
      </DialogRoot>

      <OcrPreviewDialog
        open={previewPlan !== null}
        plan={previewPlan}
        condition={condition}
        applying={applying}
        onClose={() => setPreviewPlan(null)}
        onConfirm={(fields, tables) => {
          if (previewPlan) void commitUpdate(previewPlan, fields, tables);
        }}
      />
    </>
  );
}
