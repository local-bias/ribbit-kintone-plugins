import { isHeadingTargetVisible, type ResolvedTocHeading } from './target-resolver';

const TOC_ROOT_SELECTORS = [
  '#ribbit-toc-plugin-root',
  '#ribbit-toc-sidebar-right-root',
  '[data-ribbit-toc-root="true"]',
];

let visibilityObserver: MutationObserver | null = null;
let scheduledFrameId: number | null = null;
let scheduledTimeoutId: ReturnType<typeof setTimeout> | null = null;

const isInsideTocRoot = (node: Node | null): boolean => {
  const element = node instanceof Element ? node : node?.parentElement;
  if (!element) {
    return false;
  }
  return TOC_ROOT_SELECTORS.some((selector) => element.closest(selector) !== null);
};

const areSetsEqual = (a: Set<string>, b: Set<string>): boolean => {
  if (a.size !== b.size) {
    return false;
  }
  for (const item of a) {
    if (!b.has(item)) {
      return false;
    }
  }
  return true;
};

const computeVisibleIds = (
  headings: ResolvedTocHeading[],
  rootBoundary: HTMLElement | null
): Set<string> => {
  const visible = new Set<string>();
  for (const heading of headings) {
    if (isHeadingTargetVisible(heading, rootBoundary)) {
      visible.add(heading.id);
    }
  }
  return visible;
};

/**
 * 対象要素の表示・非表示変化を監視し、変更があったときにコールバックへ通知します
 */
export function startVisibilityObserver(
  headings: ResolvedTocHeading[],
  enabled: boolean,
  onVisibilityChange: (visibleIds: Set<string>) => void,
  observeRoot: HTMLElement | null = document.querySelector<HTMLElement>('#record-gaia') ??
    document.body
): void {
  stopVisibilityObserver();

  if (!enabled) {
    onVisibilityChange(new Set(headings.map((h) => h.id)));
    return;
  }

  const rootBoundary =
    observeRoot?.id === 'record-gaia'
      ? observeRoot
      : document.querySelector<HTMLElement>('#record-gaia');

  let lastVisibleIds = computeVisibleIds(headings, rootBoundary);
  onVisibilityChange(lastVisibleIds);

  if (!observeRoot || typeof MutationObserver === 'undefined') {
    return;
  }

  const evaluate = () => {
    scheduledFrameId = null;
    scheduledTimeoutId = null;
    const nextVisibleIds = computeVisibleIds(headings, rootBoundary);
    if (!areSetsEqual(lastVisibleIds, nextVisibleIds)) {
      lastVisibleIds = nextVisibleIds;
      onVisibilityChange(nextVisibleIds);
    }
  };

  const scheduleEvaluate = () => {
    if (scheduledFrameId !== null || scheduledTimeoutId !== null) {
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      scheduledFrameId = requestAnimationFrame(evaluate);
    } else {
      scheduledTimeoutId = setTimeout(evaluate, 0);
    }
  };

  visibilityObserver = new MutationObserver((mutations) => {
    const hasRelevantMutation = mutations.some((mutation) => !isInsideTocRoot(mutation.target));
    if (!hasRelevantMutation) {
      return;
    }
    scheduleEvaluate();
  });

  visibilityObserver.observe(observeRoot, {
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden', 'aria-expanded'],
    subtree: true,
    childList: true,
  });
}

/**
 * 表示・非表示の監視を停止します
 */
export function stopVisibilityObserver(): void {
  if (visibilityObserver) {
    visibilityObserver.disconnect();
    visibilityObserver = null;
  }
  if (scheduledFrameId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(scheduledFrameId);
    scheduledFrameId = null;
  }
  if (scheduledTimeoutId !== null) {
    clearTimeout(scheduledTimeoutId);
    scheduledTimeoutId = null;
  }
}
