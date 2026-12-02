import { setGroupFieldOpen } from '@/lib/kintone-js-api';
import { store } from '@/lib/store';
import { activeHeadingIdAtom, pluginConfigAtom, tocHeadingsAtom } from './state';

const DEFAULT_HEADER_OFFSET = 140;
const MAX_LAYOUT_WAIT_FRAMES = 3;

/**
 * kintone の上部固定ヘッダー領域の高さを推定します
 */
export function getStickyHeaderOffset(): number {
  const candidates = [
    '.gaia-argoui-app-toolbar',
    '.gaia-argoui-app-edit-buttons',
    '.gaia-argoui-app-show-toolbar',
  ];

  let maxBottom = 0;
  for (const selector of candidates) {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > maxBottom && rect.bottom < window.innerHeight * 0.5) {
      maxBottom = rect.bottom;
    }
  }

  if (maxBottom > 0) {
    return Math.round(maxBottom + 16);
  }

  return DEFAULT_HEADER_OFFSET;
}

const isElementLaidOut = (el: HTMLElement): boolean => {
  const rect = el.getBoundingClientRect();
  return el.offsetParent !== null || rect.width > 0 || rect.height > 0;
};

/**
 * 指定された見出しIDの対象要素へスクロールします
 *
 * - autoOpenGroup が有効な場合、対象グループまたは親グループへ公式API（冪等）で展開を指示します
 * - 対象要素がまだ非描画の場合は数フレーム待機し、それでも非描画（autoOpenGroup=false で
 *   グループが閉じている場合等）であれば親グループ要素へフォールバックして誤スクロールを防ぎます
 */
export function scrollToHeading(headingId: string): void {
  const headings = store.get(tocHeadingsAtom);
  const heading = headings.find((h) => h.id === headingId);
  if (!heading) {
    return;
  }

  const { common } = store.get(pluginConfigAtom);
  let calledSetGroupOpen = false;

  if (common.autoOpenGroup) {
    if (heading.targetType === 'group') {
      setGroupFieldOpen(heading.targetKey, true);
      calledSetGroupOpen = true;
    } else if (heading.parentGroupCode) {
      setGroupFieldOpen(heading.parentGroupCode, true);
      calledSetGroupOpen = true;
    }
  }

  const scrollToElement = (targetEl: HTMLElement) => {
    const headerOffset = getStickyHeaderOffset();
    const targetTop = targetEl.getBoundingClientRect().top;
    const scrollY = window.scrollY;
    window.scrollTo({
      top: Math.max(0, scrollY + targetTop - headerOffset),
      behavior: 'smooth',
    });
    store.set(activeHeadingIdAtom, heading.id);
  };

  const attemptScroll = (remainingFrames: number) => {
    if (isElementLaidOut(heading.element)) {
      scrollToElement(heading.element);
      return;
    }

    if (remainingFrames > 0 && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => attemptScroll(remainingFrames - 1));
      return;
    }

    // グループが閉じたまま等で見出し自身が非描画なら、親グループへフォールバック
    if (heading.parentGroupElement && isElementLaidOut(heading.parentGroupElement)) {
      scrollToElement(heading.parentGroupElement);
      return;
    }

    scrollToElement(heading.element);
  };

  if (calledSetGroupOpen && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => attemptScroll(MAX_LAYOUT_WAIT_FRAMES));
  } else {
    attemptScroll(0);
  }
}
