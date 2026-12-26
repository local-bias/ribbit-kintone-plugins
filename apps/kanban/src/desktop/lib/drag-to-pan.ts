import type { PointerEvent } from 'react';

/** カード・ボタン・メニューなど、それ自体の操作を優先する要素 */
const INTERACTIVE_SELECTOR = 'a, button, input, [draggable="true"], [popover]';

function isOnScrollbar(element: Element, clientX: number, clientY: number): boolean {
  const rect = element.getBoundingClientRect();
  return (
    clientX >= rect.left + element.clientLeft + element.clientWidth ||
    clientY >= rect.top + element.clientTop + element.clientHeight
  );
}

/**
 * ボードの余白をマウスでつかんで横にスクロールさせる。
 * タッチ操作はブラウザ標準のスクロールに任せる。
 */
export function startDragToPan(event: PointerEvent<HTMLElement>): void {
  const board = event.currentTarget;
  const target = event.target;
  if (
    event.pointerType !== 'mouse' ||
    event.button !== 0 ||
    !(target instanceof Element) ||
    target.closest(INTERACTIVE_SELECTOR) ||
    isOnScrollbar(target, event.clientX, event.clientY) ||
    board.scrollWidth <= board.clientWidth
  ) {
    return;
  }

  const startX = event.clientX;
  const startScrollLeft = board.scrollLeft;

  const handleMove = (moveEvent: globalThis.PointerEvent): void => {
    board.dataset.panning = '';
    board.scrollLeft = startScrollLeft - (moveEvent.clientX - startX);
  };
  const handleEnd = (): void => {
    delete board.dataset.panning;
    board.removeEventListener('pointermove', handleMove);
  };

  board.setPointerCapture(event.pointerId);
  board.addEventListener('pointermove', handleMove);
  // pointerup / pointercancel のどちらで終わっても必ず発火する
  board.addEventListener('lostpointercapture', handleEnd, { once: true });
}
