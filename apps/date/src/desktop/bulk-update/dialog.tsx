import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  Loader,
  ProgressBar,
  Stack,
} from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { CalendarSync, Play } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { bulkUpdateModalAtom, closeBulkUpdateModalAtom, executeBulkUpdateAtom } from './state';

function summarizeSkippedReasons(
  skipped: { id: string; reason: string }[]
): { reason: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of skipped) {
    counts.set(item.reason, (counts.get(item.reason) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);
}

export const BulkUpdateDialog: FC = () => {
  const state = useAtomValue(bulkUpdateModalAtom);
  const closeModal = useSetAtom(closeBulkUpdateModalAtom);
  const executeUpdate = useSetAtom(executeBulkUpdateAtom);

  const open = state.status !== 'idle';
  const isBusy = state.status === 'fetching' || state.status === 'updating';

  if (!open) {
    return null;
  }

  const progressPercent =
    state.status === 'updating' && state.total > 0
      ? Math.round((state.done / state.total) * 100)
      : 0;

  return (
    <Dialog.Root open={open} onClose={closeModal} dismissible={!isBusy} size='sm'>
      <Dialog.Header
        showCloseButton={!isBusy}
        closeLabel={t('desktop.bulkUpdate.dialog.actions.cancel')}
        icon={<CalendarSync className='size-5' strokeWidth={1.75} />}
      >
        <Dialog.Title>{t('desktop.bulkUpdate.dialog.title')}</Dialog.Title>
        <Dialog.Description>{state.targetLabel}</Dialog.Description>
      </Dialog.Header>

      <Dialog.Body>
        {state.status === 'fetching' && (
          <Stack gap='md'>
            <Loader label={t('desktop.bulkUpdate.dialog.content.loader.getRecords')} />
            <ProgressBar
              indeterminate
              label={t('desktop.bulkUpdate.dialog.content.loader.getRecords')}
            />
          </Stack>
        )}

        {state.status === 'notFound' && (
          <Alert tone='info' title={t('desktop.bulkUpdate.dialog.content.notFound.title')}>
            {t('desktop.bulkUpdate.dialog.content.notFound.description')}
          </Alert>
        )}

        {state.status === 'confirm' && (
          <Stack gap='md'>
            <p className='m-0 text-sm leading-[1.65] text-fg-body'>
              {t('desktop.bulkUpdate.dialog.content.confirm.text1')}
            </p>

            <Card padding='sm' subtle elevation={0}>
              <div className='flex items-center justify-between gap-3'>
                <span className='text-sm text-fg-muted'>
                  {t('desktop.bulkUpdate.dialog.content.confirm.length')}
                </span>
                <span className='text-lg font-semibold text-fg tabular-nums'>
                  {state.recordsToUpdate.length.toLocaleString()}
                  <span className='ml-1 text-xs font-normal text-fg-muted'>
                    {t('desktop.bulkUpdate.dialog.content.confirm.unit')}
                  </span>
                </span>
              </div>
            </Card>

            {state.skipped.length > 0 && (
              <Alert
                tone='warning'
                title={`${t('desktop.bulkUpdate.dialog.content.confirm.skipped')}: ${state.skipped.length.toLocaleString()}${t('desktop.bulkUpdate.dialog.content.confirm.unit')}`}
              >
                <ul className='m-0 mt-1.5 flex list-none flex-col gap-1 p-0 text-xs'>
                  {summarizeSkippedReasons(state.skipped).map(({ reason, count }) => (
                    <li key={reason} className='flex items-start justify-between gap-2'>
                      <span className='min-w-0 wrap-anywhere'>{reason}</span>
                      <Badge tone='warning'>{`${count.toLocaleString()}${t('desktop.bulkUpdate.dialog.content.confirm.unit')}`}</Badge>
                    </li>
                  ))}
                </ul>
              </Alert>
            )}
          </Stack>
        )}

        {state.status === 'updating' && (
          <Stack gap='md'>
            <ProgressBar
              value={progressPercent}
              label={t('desktop.bulkUpdate.dialog.content.loader.updateRecords')}
              detail={`${state.done.toLocaleString()} / ${state.total.toLocaleString()} (${progressPercent}%)`}
            />
          </Stack>
        )}

        {state.status === 'success' && (
          <Alert tone='success' title={t('desktop.bulkUpdate.dialog.content.success.title')}>
            {`${state.updatedCount.toLocaleString()}${t('desktop.bulkUpdate.dialog.content.success.description')}`}
          </Alert>
        )}

        {state.status === 'error' && (
          <Stack gap='md'>
            <Alert tone='destructive' title={state.title}>
              {!state.fieldErrors && state.message && (
                <details className='mt-2'>
                  <summary className='cursor-pointer text-xs font-medium text-destructive-fg-soft'>
                    {t('desktop.bulkUpdate.dialog.content.error.details')}
                  </summary>
                  <pre className='mt-2 max-h-50 overflow-auto whitespace-pre-wrap rounded-control border border-destructive-border bg-surface p-2.5 text-xs text-fg-body'>
                    {state.message}
                  </pre>
                </details>
              )}
            </Alert>

            {state.fieldErrors && state.fieldErrors.length > 0 && (
              <div className='max-h-65 overflow-y-auto rounded-control border border-hairline bg-bg-subtle p-3'>
                <ul className='m-0 flex flex-col gap-1.5 pl-4 text-xs text-fg-body'>
                  {state.fieldErrors.map(({ fieldCode, message }) => (
                    <li key={`${fieldCode}::${message}`}>
                      <span className='font-semibold text-fg'>{fieldCode}</span>: {message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Stack>
        )}
      </Dialog.Body>

      {!isBusy && (
        <Dialog.Footer>
          {state.status === 'confirm' ? (
            <>
              <Button variant='outline' size='sm' onClick={() => closeModal()}>
                {t('desktop.bulkUpdate.dialog.actions.cancel')}
              </Button>
              <Button
                variant='primary'
                size='sm'
                startIcon={<Play className='size-3.5' strokeWidth={1.75} />}
                onClick={() => void executeUpdate()}
              >
                {t('desktop.bulkUpdate.dialog.actions.run')}
              </Button>
            </>
          ) : (
            <Button variant='primary' size='sm' onClick={() => closeModal()}>
              OK
            </Button>
          )}
        </Dialog.Footer>
      )}
    </Dialog.Root>
  );
};
