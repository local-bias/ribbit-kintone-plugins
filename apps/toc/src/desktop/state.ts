import { css } from '@emotion/css';
import { atom } from 'jotai';
import { isDev } from '@/lib/global';
import { getSidebarDisplayState, updateSidebarState } from '@/lib/kintone-js-api';
import { restorePluginConfig } from '@/lib/plugin';
import type { ResolvedTocHeading } from './target-resolver';

export const pluginConfigAtom = atom(restorePluginConfig().config);

/** デスクトップ画面上で解決された全ての見出し */
export const tocHeadingsAtom = atom<ResolvedTocHeading[]>([]);

/** 現在アクティブな（表示中の）見出しID */
export const activeHeadingIdAtom = atom<string | null>(null);

/** 現在表示状態と判定されている見出しIDの集合（nullの場合は全件表示） */
export const visibleHeadingIdsAtom = atom<Set<string> | null>(null);

/** 目次に実際に表示する見出し一覧 */
export const visibleTocHeadingsAtom = atom<ResolvedTocHeading[]>((get) => {
  const headings = get(tocHeadingsAtom);
  const visibleIds = get(visibleHeadingIdsAtom);
  if (!visibleIds) {
    return headings;
  }
  return headings.filter((heading) => visibleIds.has(heading.id));
});

export const sidebarSelectedAtom = atom<boolean>(false);

export const toggleSidebarAtom = atom(null, async (get, set) => {
  try {
    // クリック時点の選択状態
    const selected = get(sidebarSelectedAtom);

    isDev && console.log('toggleSidebarAtom called', { selected });

    // クリック後のサイドバー表示状態
    const toggled = !selected;

    const currentSidebarState = await getSidebarDisplayState();

    if (toggled && currentSidebarState !== 'CLOSED') {
      await updateSidebarState('CLOSED');
    }

    handleTocContent(toggled);
  } catch (error) {
    console.error('Error in toggleSidebarAtom:', error);
  } finally {
    set(sidebarSelectedAtom, (prev) => !prev);
  }
});

const SELECTOR = {
  SIDEBAR_CONTAINER: '.gaia-argoui-app-show-sidebar-dragged',
  SIDEBAR_DRAG_HANDLE: '.gaia-argoui-app-show-sidebar-dragger',
};

function handleTocContent(show: boolean) {
  isDev && console.log('handleTocContent', show);
  [SELECTOR.SIDEBAR_CONTAINER, SELECTOR.SIDEBAR_DRAG_HANDLE].forEach((selector) => {
    const element = document.querySelector(selector);
    if (element) {
      if (show) {
        element.classList.add(forceVisibleClassName);
      } else {
        element.classList.remove(forceVisibleClassName);
      }
    }
  });
}

const forceVisibleClassName = css`
  display: block !important;
`;
