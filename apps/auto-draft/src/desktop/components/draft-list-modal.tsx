import { useAtom, useAtomValue } from 'jotai';
import {
  currentDraftKeyAtom,
  desktopActionsAtom,
  draftListAtom,
  isDraftListOpenAtom,
} from '@/desktop/state';
import { formatMessage, formatSavedDateTime } from '@/desktop/url-builder';
import { t } from '@/lib/i18n';
import type { DraftEnvelope } from '@/schema/draft-envelope';
import { CloseIcon, ExternalLinkIcon, TrashIcon } from './icons';

function getDraftBadgeLabel(draft: DraftEnvelope): string {
  if (draft.mode === 'edit' && draft.recordId) {
    return formatMessage(t('desktop.modal.modeEdit'), draft.recordId);
  }
  if (draft.targetKey.startsWith('reuse')) {
    return t('desktop.modal.modeReuse');
  }
  return t('desktop.modal.modeCreate');
}

export default function DraftListModal() {
  const [isOpen, setIsOpen] = useAtom(isDraftListOpenAtom);
  const drafts = useAtomValue(draftListAtom);
  const currentKey = useAtomValue(currentDraftKeyAtom);
  const actions = useAtomValue(desktopActionsAtom);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label={t('desktop.modal.title')}
      tabIndex={-1}
      className='fixed inset-0 z-[9995] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]'
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setIsOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setIsOpen(false);
        }
      }}
    >
      <div className='flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl'>
        <div className='flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4'>
          <div>
            <h2 className='text-base font-semibold text-slate-900'>{t('desktop.modal.title')}</h2>
            <p className='mt-0.5 text-xs text-slate-500'>{t('desktop.modal.subtitle')}</p>
          </div>
          <button
            type='button'
            // biome-ignore lint/a11y/noAutofocus: モーダル表示直後に Esc キーおよびキーボード操作を可能にするため
            autoFocus
            onClick={() => setIsOpen(false)}
            aria-label={t('desktop.modal.close')}
            className='cursor-pointer rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700'
          >
            <CloseIcon className='h-4 w-4' />
          </button>
        </div>

        <div className='flex-1 overflow-auto p-4'>
          {drafts.length === 0 ? (
            <div className='py-10 text-center text-sm text-slate-500'>
              {t('desktop.modal.empty')}
            </div>
          ) : (
            <ul className='flex flex-col gap-2.5'>
              {drafts.map((draft) => {
                const isCurrent = draft.key === currentKey;
                return (
                  <li
                    key={draft.key}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 transition ${
                      isCurrent
                        ? 'border-blue-200 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className='min-w-0 flex-1'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            draft.mode === 'edit'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {getDraftBadgeLabel(draft)}
                        </span>
                        <span className='truncate text-sm font-medium text-slate-900'>
                          {draft.titlePreview || t('desktop.modal.noPreview')}
                        </span>
                      </div>
                      <div className='mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500'>
                        <span>
                          {t('desktop.restore.savedAtLabel')}: {formatSavedDateTime(draft.savedAt)}
                        </span>
                        <span>
                          {t('desktop.restore.changedCountLabel')}: {draft.changedFieldCodes.length}
                          {t('desktop.restore.fieldsUnit')}
                        </span>
                      </div>
                    </div>

                    <div className='flex shrink-0 items-center gap-1.5'>
                      {!isCurrent && (
                        <button
                          type='button'
                          onClick={() => actions.onOpenDraft(draft)}
                          className='inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100'
                        >
                          <ExternalLinkIcon className='h-3.5 w-3.5' />
                          <span>{t('desktop.modal.open')}</span>
                        </button>
                      )}
                      <button
                        type='button'
                        onClick={() => void actions.onDeleteDraft(draft)}
                        className='inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700'
                      >
                        <TrashIcon className='h-3.5 w-3.5' />
                        <span>{t('desktop.modal.delete')}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className='flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3'>
          <div>
            {drafts.length > 0 && (
              <button
                type='button'
                onClick={() => void actions.onClearAllDrafts()}
                className='inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50'
              >
                <TrashIcon className='h-3.5 w-3.5' />
                <span>{t('desktop.modal.clearAll')}</span>
              </button>
            )}
          </div>
          <button
            type='button'
            onClick={() => setIsOpen(false)}
            className='cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100'
          >
            {t('desktop.modal.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
