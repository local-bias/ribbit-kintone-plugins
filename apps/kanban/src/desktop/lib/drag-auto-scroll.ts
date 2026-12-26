/** 端からこの距離以内にポインターがあるとスクロールする */
const EDGE_SIZE = 80;
/** 狭い領域で全体が端として扱われないよう、端の幅を領域の長さに対する割合で抑える */
const MAX_EDGE_RATIO = 0.25;
/** 最高速度（px / ms） */
const MAX_SPEED = 1.1;
/** タブの切り替えなどで描画が途切れた直後に、大きく飛ばないようにする上限（ms） */
const MAX_FRAME_DURATION = 50;

/** ポインターの位置から、スクロールの速度（px / ms、負数は手前方向）を求める */
export function getEdgeScrollSpeed(pointer: number, start: number, end: number): number {
  const edge = Math.min(EDGE_SIZE, (end - start) * MAX_EDGE_RATIO);
  if (edge <= 0) {
    return 0;
  }
  if (pointer < start + edge) {
    return -MAX_SPEED * Math.min(1, (start + edge - pointer) / edge);
  }
  if (pointer > end - edge) {
    return MAX_SPEED * Math.min(1, (pointer - (end - edge)) / edge);
  }
  return 0;
}

export interface DragAutoScroller {
  /** ドラッグ中のポインターの位置に合わせて、ボードの横方向とカード一覧の縦方向の速度を更新する */
  update: (params: {
    board: HTMLElement;
    list: HTMLElement | null;
    clientX: number;
    clientY: number;
  }) => void;
  stop: () => void;
}

/**
 * カードのドラッグ中に、端へ近づけるだけで画面外のカラムやカードまでスクロールさせる。
 *
 * ブラウザ標準の自動スクロールはカーソル直下の1要素しか動かさず、縦に長いカラムの上では横に動かないため自前で行う。
 */
export function createDragAutoScroller(): DragAutoScroller {
  let frameId: number | null = null;
  let previousTime = 0;
  let apply: ((duration: number) => void) | null = null;
  let activeBoard: HTMLElement | null = null;

  const step = (time: number): void => {
    if (!apply) {
      frameId = null;
      return;
    }
    apply(Math.min(time - previousTime, MAX_FRAME_DURATION));
    previousTime = time;
    frameId = requestAnimationFrame(step);
  };

  return {
    update({ board, list, clientX, clientY }) {
      const boardRect = board.getBoundingClientRect();
      const speedX = getEdgeScrollSpeed(clientX, boardRect.left, boardRect.right);
      const listRect = list?.getBoundingClientRect();
      const speedY = listRect ? getEdgeScrollSpeed(clientY, listRect.top, listRect.bottom) : 0;

      if (speedX === 0 && speedY === 0) {
        apply = null;
        return;
      }
      apply = (duration) => {
        board.scrollBy({ left: speedX * duration, behavior: 'instant' });
        list?.scrollBy({ top: speedY * duration, behavior: 'instant' });
      };
      // タッチ端末向けのスナップが、少しずつのスクロールを引き戻さないようにする
      board.style.scrollSnapType = 'none';
      activeBoard = board;
      if (frameId === null) {
        previousTime = performance.now();
        frameId = requestAnimationFrame(step);
      }
    },
    stop() {
      apply = null;
      activeBoard?.style.removeProperty('scroll-snap-type');
      activeBoard = null;
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
      }
    },
  };
}
