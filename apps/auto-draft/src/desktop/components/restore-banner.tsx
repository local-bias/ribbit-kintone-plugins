import { useAtom, useAtomValue } from 'jotai';
import { desktopActionsAtom, isDiffExpandedAtom, pendingDraftAtom } from '@/desktop/state';
import { formatMessage, formatSavedDateTime } from '@/desktop/url-builder';
import { t } from '@/lib/i18n';
import { AlertTriangleIcon, RestoreIcon, TrashIcon } from './icons';
import RestoreDiffTable from './restore-diff-table';

function RestoreCardBody() {
  const pending = useAtomValue(pendingDraftAtom);
  const [isDiffExpanded, setIsDiffExpanded] = useAtom(isDiffExpandedAtom);
  const actions = useAtomValue(desktopActionsAtom);

  if (!pending) {
    return null;
  }

  const { envelope, currentRevision, isRevisionConflict, diffs, hasFileFields } = pending;
  const savedAtLabel = formatSavedDateTime(envelope.savedAt);
  const diffCount = diffs.length > 0 ? diffs.length : envelope.changedFieldCodes.length;

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex items-start gap-2.5'>
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              isRevisionConflict ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
            }`}
          >
            {isRevisionConflict ? (
              <AlertTriangleIcon className='h-4 w-4' />
            ) : (
              <RestoreIcon className='h-4 w-4' />
            )}
          </div>
          <div className='flex flex-col gap-1'>
            <div className='text-sm font-semibold text-slate-900'>{t('desktop.restore.title')}</div>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600'>
              <span>
                {t('desktop.restore.savedAtLabel')}:{' '}
                <strong className='font-medium text-slate-800'>{savedAtLabel}</strong>
              </span>
              <span>
                {t('desktop.restore.changedCountLabel')}:{' '}
                <strong className='font-medium text-slate-800'>
                  {diffCount}
                  {t('desktop.restore.fieldsUnit')}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={() => setIsDiffExpanded((prev) => !prev)}
            className='cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50'
          >
            {isDiffExpanded
              ? t('desktop.restore.button.hideDiff')
              : t('desktop.restore.button.toggleDiff')}
          </button>
          <button
            type='button'
            onClick={() => void actions.onDiscard()}
            className='inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700'
          >
            <TrashIcon className='h-3.5 w-3.5' />
            {t('desktop.restore.button.discard')}
          </button>
          <button
            type='button'
            onClick={() => void actions.onRestore()}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition ${
              isRevisionConflict
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <RestoreIcon className='h-3.5 w-3.5' />
            {t('desktop.restore.button.restore')}
          </button>
        </div>
      </div>

      {isRevisionConflict && (
        <div
          role='alert'
          className='flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900'
        >
          <AlertTriangleIcon className='mt-0.5 h-4 w-4 shrink-0 text-amber-600' />
          <span>
            {formatMessage(
              t('desktop.restore.conflictWarning'),
              envelope.baseRevision ?? '?',
              currentRevision ?? '?'
            )}
          </span>
        </div>
      )}

      {hasFileFields && (
        <p className='text-[11px] text-slate-500'>{t('desktop.restore.fileNote')}</p>
      )}

      {isDiffExpanded && <RestoreDiffTable />}
    </div>
  );
}

export default function RestoreBanner() {
  const pending = useAtomValue(pendingDraftAtom);
  if (!pending) {
    return null;
  }

  if (pending.presentation === 'dialog') {
    return (
      <div
        role='dialog'
        aria-modal='true'
        aria-label={t('desktop.restore.title')}
        className='fixed inset-0 z-[9990] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]'
      >
        <div className='max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl'>
          <RestoreCardBody />
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label={t('desktop.restore.title')}
      className='fixed top-3 left-1/2 z-[9980] max-h-[calc(100vh-1.5rem)] w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 overflow-y-auto rounded-xl border border-blue-200 bg-white/95 p-4 shadow-lg backdrop-blur-xs'
    >
      <RestoreCardBody />
    </section>
  );
}
