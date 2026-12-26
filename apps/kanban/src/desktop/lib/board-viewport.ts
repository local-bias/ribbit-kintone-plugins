/** ボードの下に残す余白 */
const BOTTOM_GUTTER = 16;
/** この高さを確保できるなら、ページをスクロールせずにボード全体を見せる */
const COMFORTABLE_HEIGHT = 480;
const MIN_HEIGHT = 320;

interface BoardSizeInput {
  /** スクロールしていない状態での、画面上端からボードまでの距離 */
  top: number;
  /** スクロールしていない状態での、画面左端からボードまでの距離 */
  left: number;
  viewportWidth: number;
  viewportHeight: number;
  /** 画面上部に固定表示される kintone ヘッダーの高さ */
  headerHeight: number;
}

interface BoardSize {
  height: number;
  maxWidth: number;
}

/**
 * ボードを画面内に収める寸法を求める。
 *
 * 高さを画面内に収めるのは、横スクロールバーを常に見える位置に置くため。
 * 上に他のプラグインなどが並んで残りが狭い場合は画面1枚分の高さにし、ページを送ればボード全体が見えるようにする。
 */
export function calculateBoardSize({
  top,
  left,
  viewportWidth,
  viewportHeight,
  headerHeight,
}: BoardSizeInput): BoardSize {
  const remainingHeight = viewportHeight - top - BOTTOM_GUTTER;
  const fullHeight = viewportHeight - headerHeight - BOTTOM_GUTTER;
  const height =
    remainingHeight >= COMFORTABLE_HEIGHT ? remainingHeight : Math.max(fullHeight, MIN_HEIGHT);

  return {
    height: Math.floor(height),
    maxWidth: Math.max(0, Math.floor(viewportWidth - left)),
  };
}

/** 祖先のスクロール量を足し戻し、スクロールしていない状態での位置を求める */
function getRestingPosition(element: HTMLElement): { top: number; left: number } {
  const rect = element.getBoundingClientRect();
  const root = element.getRootNode();
  let ancestor = root instanceof ShadowRoot ? root.host.parentElement : element.parentElement;
  let { top, left } = rect;
  while (ancestor) {
    top += ancestor.scrollTop;
    left += ancestor.scrollLeft;
    ancestor = ancestor.parentElement;
  }
  return { top, left };
}

/**
 * ボードの寸法を画面に追従させる ref コールバック。
 *
 * カスタムビューの祖先が内容に合わせて伸びる要素（table / inline-block / flex など）だと、
 * CSS だけではカラムの合計幅までページごと広がってしまうため、実測値で上限を与える。
 */
export function attachBoardViewport(element: HTMLElement | null): (() => void) | undefined {
  if (!element) {
    return undefined;
  }

  const update = (): void => {
    if (element.getClientRects().length === 0) {
      return;
    }
    const headerHeight = Number.parseFloat(
      getComputedStyle(element).getPropertyValue('--rb-kintone-header-h')
    );
    const { height, maxWidth } = calculateBoardSize({
      ...getRestingPosition(element),
      viewportWidth: document.documentElement.clientWidth,
      viewportHeight: window.innerHeight,
      headerHeight: Number.isNaN(headerHeight) ? 0 : headerHeight,
    });
    element.style.setProperty('--kanban-board-h', `${height}px`);
    element.style.setProperty('--kanban-board-max-w', `${maxWidth}px`);
  };

  let frameId = 0;
  const scheduleUpdate = (): void => {
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(update);
  };

  update();
  window.addEventListener('resize', scheduleUpdate);
  // 他のプラグインが上に要素を差し込むなど、ページの構成が変わったときに測り直す
  const observer = new ResizeObserver(scheduleUpdate);
  observer.observe(document.body);

  return () => {
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', scheduleUpdate);
    observer.disconnect();
  };
}
