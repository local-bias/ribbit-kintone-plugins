export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface AnchorRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** メニューと画面の端の間にとる最小の余白（px） */
export const VIEWPORT_MARGIN = 4;

const clamp = (value: number, size: number, limit: number): number =>
  Math.max(VIEWPORT_MARGIN, Math.min(value, limit - size - VIEWPORT_MARGIN));

/**
 * 右クリックした位置にメニューを置くときの左上の座標を返す。
 * 右や下にはみ出す場合は、その位置を基準に反対側へ反転し、それでもはみ出すなら画面内に収める。
 */
export function placeAtPoint(point: Point, size: Size, viewport: Size): Point {
  const x = point.x + size.width > viewport.width ? point.x - size.width : point.x;
  const y = point.y + size.height > viewport.height ? point.y - size.height : point.y;
  return {
    x: clamp(x, size.width, viewport.width),
    y: clamp(y, size.height, viewport.height),
  };
}

export interface PlaceBesideOptions {
  /** 基準要素とメニューの間の距離（px） */
  sideOffset: number;
  /** 基準要素の上端からのずれ（px） */
  alignOffset: number;
}

/**
 * サブメニューを基準要素（サブメニューを開く項目）の横に置くときの左上の座標を返す。
 * 右に置くとはみ出す場合は左に置き、縦は画面内に収める。
 */
export function placeBeside(
  anchor: AnchorRect,
  size: Size,
  viewport: Size,
  options: PlaceBesideOptions
): Point {
  const { sideOffset, alignOffset } = options;
  const right = anchor.right + sideOffset;
  const x = right + size.width > viewport.width ? anchor.left - sideOffset - size.width : right;
  return {
    x: clamp(x, size.width, viewport.width),
    y: clamp(anchor.top + alignOffset, size.height, viewport.height),
  };
}
