import { getAppId, getQueryCondition } from '@konomi-app/kintone-utilities';
import { Alert, Button, Dialog, ProgressBar, Stack, TextField } from '@repo/design-system';
import { downloadBlob, extractKintoneErrorMessage } from '@repo/utils';
import { Check, Download, Trash2 } from 'lucide-react';
import { type FC, useState } from 'react';
import { buildBackupCsv, buildBackupFileName, getBackupOmissions } from '@/lib/backup';
import { extractRecordIds, getDeleteBlockReason } from '@/lib/delete-guard';
import { t } from '@/lib/i18n';
import { type DeleteTarget, deleteRecordsByIds, fetchDeleteTarget } from '@/lib/kintone';
import type { PluginCondition } from '@/schema/plugin-config';

type Phase = 'fetching' | 'review' | 'deleting' | 'done' | 'error';

type Session = {
  app: string;
  hasFilter: boolean;
  target: DeleteTarget;
  ids: number[];
};

const SAMPLE_SIZE = 10;

type Props = {
  condition: PluginCondition;
};

export const BulkDeleteButton: FC<Props> = ({ condition }) => {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('fetching');
  const [session, setSession] = useState<Session | null>(null);
  const [backupSaved, setBackupSaved] = useState(false);
  const [countInput, setCountInput] = useState('');
  const [deletedCount, setDeletedCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const label = condition.buttonLabel.trim() || t('desktop.button.default');
  const busy = phase === 'fetching' || phase === 'deleting';

  const reset = () => {
    setSession(null);
    setBackupSaved(false);
    setCountInput('');
    setDeletedCount(0);
    setErrorMessage(null);
  };

  const handleOpen = async () => {
    reset();
    setPhase('fetching');
    setOpen(true);
    try {
      const app = getAppId();
      if (!app) {
        throw new Error('アプリ ID を取得できませんでした');
      }
      const filter = getQueryCondition() ?? '';
      const target = await fetchDeleteTarget({ app, condition: filter });
      setSession({
        app: String(app),
        hasFilter: filter.trim() !== '',
        target,
        ids: extractRecordIds(target.records),
      });
      setPhase('review');
    } catch (error) {
      console.error('[safe-bulk-delete] 対象レコードの取得に失敗しました', error);
      setErrorMessage(`${t('desktop.error.fetch')}: ${extractKintoneErrorMessage(error)}`);
      setPhase('error');
    }
  };

  const handleClose = () => {
    if (busy) {
      return;
    }
    const shouldReload = phase === 'done' || (phase === 'error' && deletedCount > 0);
    setOpen(false);
    reset();
    if (shouldReload) {
      location.reload();
    }
  };

  const handleBackup = () => {
    if (!session) {
      return;
    }
    const csv = buildBackupCsv(session.target.fields, session.target.records);
    const fileName = buildBackupFileName(session.app, session.ids.length, new Date());
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), fileName, {
      revokeDelayMs: 10_000,
    });
    setBackupSaved(true);
  };

  const handleDelete = async () => {
    if (!session) {
      return;
    }
    setPhase('deleting');
    setDeletedCount(0);
    try {
      await deleteRecordsByIds({
        app: session.app,
        ids: session.ids,
        onProgress: setDeletedCount,
      });
      setDeletedCount(session.ids.length);
      setPhase('done');
    } catch (error) {
      console.error('[safe-bulk-delete] 削除に失敗しました', error);
      setErrorMessage(extractKintoneErrorMessage(error));
      setPhase('error');
    }
  };

  const targetCount = session?.ids.length ?? 0;
  const blockReason = getDeleteBlockReason({
    targetCount,
    maxRecords: condition.maxRecords,
    backupRequired: condition.backupRequired,
    backupSaved,
    countConfirmationRequired: condition.countConfirmationRequired,
    countInput,
  });
  const omissions = session ? getBackupOmissions(session.target.fields) : null;
  const sampleNumbers = session
    ? session.target.records
        .slice(0, SAMPLE_SIZE)
        .map((record) => {
          const code = session.target.recordNumberCode;
          const field = code ? record[code] : record.$id;
          return String(field?.value ?? '');
        })
        .filter(Boolean)
    : [];
  const deletePercent =
    targetCount > 0 ? Math.min(100, Math.round((deletedCount / targetCount) * 100)) : 0;

  return (
    <>
      <Button
        variant='outline'
        size='md'
        startIcon={<Trash2 className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
        onClick={() => void handleOpen()}
      >
        {label}
      </Button>

      <Dialog.Root open={open} dismissible={!busy} onClose={handleClose} size='md'>
        <Dialog.Header closeLabel={t('desktop.dialog.close')}>
          <Dialog.Title>{t('desktop.dialog.title')}</Dialog.Title>
          <Dialog.Description>{t('desktop.dialog.description')}</Dialog.Description>
        </Dialog.Header>

        <Dialog.Body>
          <Stack gap='md'>
            {phase === 'fetching' && (
              <ProgressBar indeterminate label={t('desktop.fetch.progress')} />
            )}

            {phase === 'review' && session && (
              <>
                <div className='flex items-baseline gap-2'>
                  <span className='text-sm text-fg-muted'>{t('desktop.review.count')}</span>
                  <strong className='text-2xl tabular-nums text-fg'>
                    {targetCount.toLocaleString()}
                  </strong>
                  <span className='text-sm text-fg-muted'>{t('desktop.review.unit')}</span>
                </div>

                {targetCount === 0 && <Alert tone='info'>{t('desktop.review.empty')}</Alert>}
                {targetCount > 0 && !session.hasFilter && (
                  <Alert tone='warning'>{t('desktop.review.noFilter')}</Alert>
                )}
                {blockReason === 'overLimit' && (
                  <Alert tone='destructive'>
                    {t('desktop.review.overLimit', condition.maxRecords.toLocaleString())}
                  </Alert>
                )}

                {targetCount > 0 && sampleNumbers.length > 0 && (
                  <div>
                    <div className='mb-1 text-xs font-semibold text-fg-muted'>
                      {t('desktop.review.sample')}
                    </div>
                    <p className='m-0 text-sm tabular-nums text-fg-body'>
                      {sampleNumbers.join(', ')}
                      {targetCount > sampleNumbers.length ? ' …' : ''}
                    </p>
                  </div>
                )}

                {targetCount > 0 && blockReason !== 'overLimit' && (
                  <>
                    <Stack gap='sm'>
                      <div className='text-sm font-semibold text-fg'>
                        {t('desktop.backup.title')}
                      </div>
                      {!condition.backupRequired && (
                        <p className='m-0 text-xs text-fg-muted'>{t('desktop.backup.optional')}</p>
                      )}
                      <div>
                        <Button
                          variant={backupSaved ? 'outline' : 'primary'}
                          startIcon={
                            backupSaved ? (
                              <Check className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />
                            ) : (
                              <Download className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />
                            )
                          }
                          onClick={handleBackup}
                        >
                          {backupSaved ? t('desktop.backup.saved') : t('desktop.backup.button')}
                        </Button>
                      </div>
                      {omissions?.hasSubtable && (
                        <p className='m-0 text-xs text-fg-muted'>
                          {t('desktop.backup.omitSubtable')}
                        </p>
                      )}
                      {omissions?.hasFile && (
                        <p className='m-0 text-xs text-fg-muted'>{t('desktop.backup.omitFile')}</p>
                      )}
                    </Stack>

                    {condition.countConfirmationRequired && (
                      <Stack gap='sm'>
                        <div className='text-sm font-semibold text-fg'>
                          {t('desktop.confirm.title')}
                        </div>
                        <TextField
                          label={t('desktop.confirm.label')}
                          value={countInput}
                          inputMode='numeric'
                          autoComplete='off'
                          width='sm'
                          helperText={t('desktop.confirm.helper')}
                          onChange={(event) => setCountInput(event.target.value)}
                        />
                      </Stack>
                    )}
                  </>
                )}
              </>
            )}

            {phase === 'deleting' && (
              <ProgressBar
                value={deletePercent}
                label={t('desktop.execute.progress')}
                detail={`${deletedCount.toLocaleString()} / ${targetCount.toLocaleString()}`}
              />
            )}

            {phase === 'done' && (
              <Alert tone='success'>{t('desktop.done.title', targetCount.toLocaleString())}</Alert>
            )}

            {phase === 'error' && (
              <Alert tone='destructive' title={t('desktop.error.title')}>
                <Stack gap='xs'>
                  {errorMessage && <span>{errorMessage}</span>}
                  {deletedCount > 0 && (
                    <span>{t('desktop.error.partial', deletedCount.toLocaleString())}</span>
                  )}
                </Stack>
              </Alert>
            )}
          </Stack>
        </Dialog.Body>

        <Dialog.Footer>
          {phase === 'done' || phase === 'error' ? (
            <Button variant='primary' onClick={handleClose}>
              {phase === 'done' ? t('desktop.done.reload') : t('desktop.dialog.close')}
            </Button>
          ) : (
            <>
              <Button variant='outline' disabled={busy} onClick={handleClose}>
                {t('desktop.dialog.cancel')}
              </Button>
              {phase !== 'fetching' && (
                <Button
                  variant='destructive'
                  loading={phase === 'deleting'}
                  disabled={blockReason !== null}
                  startIcon={<Trash2 className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
                  onClick={() => void handleDelete()}
                >
                  {t('desktop.execute.button', targetCount.toLocaleString())}
                </Button>
              )}
            </>
          )}
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};
