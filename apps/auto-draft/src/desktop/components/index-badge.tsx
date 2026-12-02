import { useAtomValue, useSetAtom } from 'jotai';
import {
  desktopActionsAtom,
  draftListAtom,
  isDraftListOpenAtom,
  showIndexBadgeAtom,
} from '@/desktop/state';
import { formatMessage } from '@/desktop/url-builder';
import { t } from '@/lib/i18n';
import { ListIcon } from './icons';

export default function IndexBadge() {
  const visible = useAtomValue(showIndexBadgeAtom);
  const drafts = useAtomValue(draftListAtom);
  const actions = useAtomValue(desktopActionsAtom);
  const setListOpen = useSetAtom(isDraftListOpenAtom);

  if (!visible || drafts.length === 0) {
    return null;
  }

  const handleClick = () => {
    void actions.onRefreshList();
    setListOpen(true);
  };

  return (
    <button
      type='button'
      onClick={handleClick}
      className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-100'
    >
      <ListIcon className='h-3.5 w-3.5' />
      <span>{formatMessage(t('desktop.index.badgeLabel'), drafts.length)}</span>
    </button>
  );
}
