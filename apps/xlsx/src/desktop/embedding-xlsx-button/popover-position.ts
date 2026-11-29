export type RectLike = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

export type SizeLike = {
  width: number;
  height: number;
};

/**
 * CSS Anchor Positioning 非対応ブラウザ向けに、
 * ポップオーバーをトリガーの下（はみ出す場合は上・左右反転）へ配置する座標を計算します。
 */
export function computeFallbackPopoverPosition(
  triggerRect: RectLike,
  menuSize: SizeLike,
  viewport: SizeLike,
  gap = 4,
  margin = 8
): { top: number; left: number } {
  const maxTop = Math.max(margin, viewport.height - menuSize.height - margin);
  let top = triggerRect.bottom + gap;
  if (top + menuSize.height > viewport.height - margin) {
    const aboveTop = triggerRect.top - gap - menuSize.height;
    if (aboveTop >= margin) {
      top = aboveTop;
    }
  }
  top = Math.max(margin, Math.min(top, maxTop));

  const maxLeft = Math.max(margin, viewport.width - menuSize.width - margin);
  let left = triggerRect.left;
  if (left + menuSize.width > viewport.width - margin) {
    const rightAlignedLeft = triggerRect.right - menuSize.width;
    if (rightAlignedLeft >= margin) {
      left = rightAlignedLeft;
    }
  }
  left = Math.max(margin, Math.min(left, maxLeft));

  return { top, left };
}
