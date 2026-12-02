import { useAtomValue, useSetAtom } from 'jotai';
import {
  autosaveStatusAtom,
  desktopActionsAtom,
  draftListAtom,
  hasCurrentDraftAtom,
  isDraftListOpenAtom,
  showStatusBarAtom,
} from '@/desktop/state';
import { formatSavedTime } from '@/desktop/url-builder';
import { t } from '@/lib/i18n';
import { AlertTriangleIcon, ListIcon, SaveIcon, TrashIcon } from './icons';

export default function StatusBar() {
  const visible = useAtomValue(showStatusBarAtom);
  const status = useAtomValue(autosaveStatusAtom);
  const hasCurrentDraft = useAtomValue(hasCurrentDraftAtom);
  const draftList = useAtomValue(draftListAtom);
  const actions = useAtomValue(desktopActionsAtom);
  const setListOpen = useSetAtom(isDraftListOpenAtom);

  if (!visible) {
    return null;
  }

  let dotClass = 'bg-slate-400';
  let statusText = t('desktop.status.idle');

  switch (status.state) {
    case 'paused':
      dotClass = 'bg-amber-500';
      statusText = t('desktop.status.paused');
      break;
    case 'saving':
      dotClass = 'bg-blue-500 animate-pulse';
      statusText = t('desktop.status.saving');
      break;
    case 'saved':
      dotClass = 'bg-emerald-500';
      statusText = `${t('desktop.status.saved')} (${formatSavedTime(status.savedAt)})`;
      break;
    case 'quota-exceeded':
      dotClass = 'bg-red-500';
      statusText = t('desktop.status.quotaExceeded');
      break;
    case 'error':
      dotClass = 'bg-red-500';
      statusText = t('desktop.status.error');
      break;
    default:
      break;
  }

  const isWarning = status.state === 'quota-exceeded' || status.state === 'error';

  const handleOpenList = () => {
    void actions.onRefreshList();
    setListOpen(true);
  };

  return (
    <div
      role='status'
      aria-live='polite'
      className={`fixed right-4 bottom-4 z-[9970] flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs shadow-lg backdrop-blur-xs ${
        isWarning
          ? 'border-red-300 bg-red-50/95 text-red-800'
          : 'border-slate-200 bg-white/95 text-slate-700'
      }`}
    >
      <span className='inline-flex items-center gap-1.5 font-medium'>
        {isWarning ? (
          <AlertTriangleIcon className='h-3.5 w-3.5 shrink-0 text-red-600' />
        ) : (
          <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
        )}
        <span>{statusText}</span>
      </span>

      <span className='h-3.5 w-px bg-slate-200' aria-hidden='true' />

      <div className='flex items-center gap-1'>
        <button
          type='button'
          onClick={() => void actions.onSaveNow()}
          disabled={status.state === 'saving' || status.state === 'quota-exceeded'}
          className='inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40'
        >
          <SaveIcon className='h-3.5 w-3.5' />
          <span>{t('desktop.status.saveNow')}</span>
        </button>

        {hasCurrentDraft && (
          <button
            type='button'
            onClick={() => void actions.onDeleteCurrent()}
            className='inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700'
          >
            <TrashIcon className='h-3.5 w-3.5' />
            <span>{t('desktop.status.deleteCurrent')}</span>
          </button>
        )}

        <button
          type='button'
          onClick={handleOpenList}
          className='inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100'
        >
          <ListIcon className='h-3.5 w-3.5' />
          <span>{t('desktop.status.openList')}</span>
          {draftList.length > 0 && (
            <span className='rounded-full bg-slate-200 px-1.5 text-[10px] font-semibold text-slate-700'>
              {draftList.length}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
