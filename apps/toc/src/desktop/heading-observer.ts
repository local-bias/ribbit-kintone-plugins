import { store } from '@/lib/store';
import { getStickyHeaderOffset } from './actions';
import { activeHeadingIdAtom } from './state';
import type { ResolvedTocHeading } from './target-resolver';

/** IntersectionObserverのインスタンス */
let headingObserver: IntersectionObserver | null = null;

/** 監視対象DOM要素から見出しIDを引くためのマップ */
let elementToHeadingId = new WeakMap<Element, string>();

/**
 * グループ要素は配下フィールド全体を含み縦に長いため、ヘッダー要素（.group-label-gaia）を
 * 監視対象にすることで子見出しとのアクティブ切替精度を高める
 */
const getObserveElement = (heading: ResolvedTocHeading): HTMLElement => {
  if (heading.targetType === 'group') {
    return heading.element.querySelector<HTMLElement>('.group-label-gaia') ?? heading.element;
  }
  return heading.element;
};

/**
 * 見出し要素の監視を開始
 * スクロール位置に応じて現在表示中の見出しを追跡する
 */
export function startHeadingObserver(headings: ResolvedTocHeading[]) {
  stopHeadingObserver({ preserveActiveIfIncluded: headings });

  if (!headings.length || typeof IntersectionObserver === 'undefined') {
    store.set(activeHeadingIdAtom, null);
    return;
  }

  const headerOffset = getStickyHeaderOffset();
  const rootMargin = `-${headerOffset}px 0px -60% 0px`;

  elementToHeadingId = new WeakMap<Element, string>();

  headingObserver = new IntersectionObserver(
    (entries) => {
      const visibleEntries = entries.filter((entry) => entry.isIntersecting);

      if (visibleEntries.length === 0) {
        return;
      }

      const topEntry = visibleEntries.reduce((prev, current) => {
        return prev.boundingClientRect.top < current.boundingClientRect.top ? prev : current;
      });

      const headingId = elementToHeadingId.get(topEntry.target);
      if (headingId) {
        store.set(activeHeadingIdAtom, headingId);
      }
    },
    {
      rootMargin,
      threshold: 0,
    }
  );

  for (const heading of headings) {
    const observeTarget = getObserveElement(heading);
    elementToHeadingId.set(observeTarget, heading.id);
    headingObserver.observe(observeTarget);
  }
}

/**
 * 見出し要素の監視を停止
 */
export function stopHeadingObserver(options?: { preserveActiveIfIncluded?: ResolvedTocHeading[] }) {
  if (headingObserver) {
    headingObserver.disconnect();
    headingObserver = null;
  }

  const preserveList = options?.preserveActiveIfIncluded;
  if (preserveList) {
    const currentActive = store.get(activeHeadingIdAtom);
    if (currentActive && !preserveList.some((h) => h.id === currentActive)) {
      store.set(activeHeadingIdAtom, null);
    }
  } else {
    store.set(activeHeadingIdAtom, null);
  }
}
