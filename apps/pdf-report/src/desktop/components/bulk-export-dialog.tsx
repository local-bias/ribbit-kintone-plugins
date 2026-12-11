import { getQuery, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { Alert, Button, Combobox, Dialog, ProgressBar, rbToast, Stack } from '@repo/design-system';
import { Archive, Files, FileText } from 'lucide-react';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import {
  type BulkOutputMode,
  type BulkProgress,
  generateBulkReport,
  triggerBrowserDownload,
} from '@/lib/pdf/generator';
import { fetchRecordsUpToLimit } from '@/lib/record-fetcher';
import { loadTemplateAsset } from '@/lib/template-repository';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';

type BulkExportButtonProps = {
  common: PluginCommonConfig;
  conditions: PluginCondition[];
  appId: string;
  displayedRecords: kintoneAPI.RecordData[];
};

type RecordScope = 'query' | 'displayed';

type DialogNotice = {
  tone: 'info' | 'warning' | 'destructive';
  message: string;
};

export const BulkExportButton: FC<BulkExportButtonProps> = ({
  common,
  conditions,
  appId,
  displayedRecords,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(conditions[0]?.id ?? '');
  const selectedCondition = conditions.find((c) => c.id === selectedId) ?? conditions[0];

  const [mode, setMode] = useState<BulkOutputMode>(
    selectedCondition?.indexOutput.defaultMode ?? 'zip'
  );
  const [scope, setScope] = useState<RecordScope>('displayed');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [notice, setNotice] = useState<DialogNotice | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const conditionOptions = useMemo(
    () =>
      conditions.map((cond) => ({
        value: cond.id,
        label: cond.name,
        meta: `テンプレート #${cond.templateRecordId} · 上限 ${cond.indexOutput.maxRecords} 件`,
        icon: <FileText size={16} strokeWidth={1.75} />,
      })),
    [conditions]
  );

  if (!selectedCondition) return null;

  const handleOpen = () => {
    setMode(selectedCondition.indexOutput.defaultMode);
    setProgress(null);
    setNotice(null);
    setOpen(true);
  };

  const handleConditionChange = (id: string) => {
    if (!id) return;
    setSelectedId(id);
    const next = conditions.find((c) => c.id === id);
    if (next) {
      setMode(next.indexOutput.defaultMode);
    }
  };

  const handleStart = async () => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setRunning(true);
    setProgress(null);
    setNotice(null);

    try {
      let targetRecords: kintoneAPI.RecordData[];
      if (scope === 'displayed') {
        targetRecords = displayedRecords.slice(0, selectedCondition.indexOutput.maxRecords);
      } else {
        const rawQuery = getQuery() ?? '';
        const { records, truncated } = await fetchRecordsUpToLimit({
          appId,
          rawQuery,
          maxRecords: selectedCondition.indexOutput.maxRecords,
          guestSpaceId: GUEST_SPACE_ID,
          signal: controller.signal,
        });
        targetRecords = records;
        if (truncated && mountedRef.current) {
          setNotice({
            tone: 'warning',
            message: `安全上限（${selectedCondition.indexOutput.maxRecords}件）を超えるため先頭${selectedCondition.indexOutput.maxRecords}件を出力します。`,
          });
        }
      }

      if (targetRecords.length === 0) {
        if (mountedRef.current) {
          setNotice({ tone: 'destructive', message: '出力対象のレコードがありません。' });
        }
        return;
      }

      controller.signal.throwIfAborted();

      const asset = await loadTemplateAsset({
        templateApp: common.templateApp,
        recordId: selectedCondition.templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      });

      const result = await generateBulkReport({
        asset,
        records: targetRecords,
        appId,
        mode,
        fileNameTemplate: selectedCondition.fileNameTemplate,
        zipFileNameTemplate: selectedCondition.zipFileNameTemplate,
        fontConfig: common.fonts,
        guestSpaceId: GUEST_SPACE_ID,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (!mountedRef.current) return;
      triggerBrowserDownload(result.bytes, result.fileName, result.mimeType);
      setOpen(false);
      rbToast.success(`${result.count}件の帳票を ${result.fileName} として出力しました`);
    } catch (error) {
      if (!mountedRef.current) return;
      if (controller.signal.aborted) {
        setNotice({ tone: 'info', message: '一括PDF出力をキャンセルしました。' });
      } else {
        setNotice({
          tone: 'destructive',
          message: `一括PDF出力に失敗しました: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    } finally {
      abortControllerRef.current = null;
      if (mountedRef.current) {
        setRunning(false);
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const percent =
    progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <>
      <Button
        variant='primary'
        size='md'
        startIcon={<Archive className='h-4 w-4' strokeWidth={1.75} />}
        onClick={handleOpen}
      >
        {t('desktop.button.bulkExport')}
      </Button>

      <Dialog.Root
        open={open}
        dismissible={!running}
        onClose={() => {
          if (!running) setOpen(false);
        }}
        size='md'
      >
        <Dialog.Header closeLabel={t('desktop.bulk.close')}>
          <Dialog.Title>{t('desktop.bulk.title')}</Dialog.Title>
          <Dialog.Description>
            対象レコード範囲と出力形式を選択してクライアント完結で帳票を生成します。
          </Dialog.Description>
        </Dialog.Header>

        <Dialog.Body>
          <Stack gap='md'>
            {notice && <Alert tone={notice.tone}>{notice.message}</Alert>}

            <Combobox
              label='出力する帳票テンプレート'
              value={selectedCondition.id}
              options={conditionOptions}
              disabled={running}
              clearable={false}
              onChange={(id) => handleConditionChange(id)}
            />

            <div>
              <div className='mb-1.5 text-xs font-semibold text-fg-muted'>対象レコード範囲</div>
              <div className='grid grid-cols-2 gap-2.5'>
                <button
                  type='button'
                  disabled={running}
                  onClick={() => setScope('displayed')}
                  className={`cursor-pointer rounded-control border p-3 text-left transition ${
                    scope === 'displayed'
                      ? 'border-primary bg-primary-wash text-primary'
                      : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                  }`}
                >
                  <div className='text-xs font-semibold'>現在ページの表示分</div>
                  <div className='mt-0.5 text-2xs text-fg-muted tabular-nums'>
                    {displayedRecords.length} 件
                  </div>
                </button>
                <button
                  type='button'
                  disabled={running}
                  onClick={() => setScope('query')}
                  className={`cursor-pointer rounded-control border p-3 text-left transition ${
                    scope === 'query'
                      ? 'border-primary bg-primary-wash text-primary'
                      : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                  }`}
                >
                  <div className='text-xs font-semibold'>現在の絞り込み全件</div>
                  <div className='mt-0.5 text-2xs text-fg-muted tabular-nums'>
                    上限 {selectedCondition.indexOutput.maxRecords} 件
                  </div>
                </button>
              </div>
            </div>

            <div>
              <div className='mb-1.5 text-xs font-semibold text-fg-muted'>出力形式</div>
              <div className='grid grid-cols-2 gap-2.5'>
                <button
                  type='button'
                  disabled={running}
                  onClick={() => setMode('zip')}
                  className={`flex cursor-pointer items-center gap-2 rounded-control border p-3 text-left text-xs transition ${
                    mode === 'zip'
                      ? 'border-primary bg-primary-wash text-primary'
                      : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                  }`}
                >
                  <Archive className='h-4 w-4 shrink-0' strokeWidth={1.75} />
                  <span className='font-semibold'>{t('desktop.bulk.mode.zip')}</span>
                </button>
                <button
                  type='button'
                  disabled={running}
                  onClick={() => setMode('merged')}
                  className={`flex cursor-pointer items-center gap-2 rounded-control border p-3 text-left text-xs transition ${
                    mode === 'merged'
                      ? 'border-primary bg-primary-wash text-primary'
                      : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                  }`}
                >
                  <Files className='h-4 w-4 shrink-0' strokeWidth={1.75} />
                  <span className='font-semibold'>{t('desktop.bulk.mode.merged')}</span>
                </button>
              </div>
            </div>

            {running && (
              <ProgressBar
                indeterminate={!progress}
                value={percent}
                label={
                  progress?.phase === 'packaging'
                    ? mode === 'zip'
                      ? 'ZIPファイルを作成中...'
                      : 'PDFを結合中...'
                    : progress
                      ? `PDF生成中 (${progress.current} / ${progress.total} 件)`
                      : 'レコード・テンプレートを読み込み中...'
                }
                detail={progress ? `${percent}%` : undefined}
              />
            )}
          </Stack>
        </Dialog.Body>

        <Dialog.Footer>
          {running ? (
            <Button variant='destructive-outline' onClick={handleCancel}>
              {t('desktop.bulk.cancel')}
            </Button>
          ) : (
            <>
              <Button variant='outline' onClick={() => setOpen(false)}>
                {t('desktop.bulk.close')}
              </Button>
              <Button variant='primary' onClick={handleStart}>
                {t('desktop.bulk.start')}
              </Button>
            </>
          )}
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};
