import { describe, expect, it } from 'vitest';
import { placeAtPoint, placeBeside, VIEWPORT_MARGIN } from './position';

const viewport = { width: 1000, height: 800 };
const size = { width: 200, height: 300 };

describe('placeAtPoint', () => {
  it('収まるなら、指定した位置を左上にして置く', () => {
    expect(placeAtPoint({ x: 100, y: 50 }, size, viewport)).toEqual({ x: 100, y: 50 });
  });

  it('右にはみ出すなら、指定した位置の左側に置く', () => {
    expect(placeAtPoint({ x: 900, y: 50 }, size, viewport)).toEqual({ x: 700, y: 50 });
  });

  it('下にはみ出すなら、指定した位置の上側に置く', () => {
    expect(placeAtPoint({ x: 100, y: 700 }, size, viewport)).toEqual({ x: 100, y: 400 });
  });

  it('反転してもはみ出すなら、画面の端から余白をとった位置に収める', () => {
    const tall = { width: 200, height: 790 };

    expect(placeAtPoint({ x: 100, y: 400 }, tall, viewport)).toEqual({
      x: 100,
      y: VIEWPORT_MARGIN,
    });
  });
});

describe('placeBeside', () => {
  const anchor = { top: 100, right: 400, bottom: 132, left: 220 };

  it('収まるなら、基準要素の右側に、上端を揃えて置く', () => {
    expect(placeBeside(anchor, size, viewport, { sideOffset: 2, alignOffset: -5 })).toEqual({
      x: 402,
      y: 95,
    });
  });

  it('右にはみ出すなら、基準要素の左側に置く', () => {
    const rightAnchor = { top: 100, right: 950, bottom: 132, left: 780 };

    expect(placeBeside(rightAnchor, size, viewport, { sideOffset: 2, alignOffset: 0 })).toEqual({
      x: 578,
      y: 100,
    });
  });

  it('下にはみ出すなら、画面の下端に収める', () => {
    const lowAnchor = { top: 700, right: 400, bottom: 732, left: 220 };

    expect(placeBeside(lowAnchor, size, viewport, { sideOffset: 0, alignOffset: 0 })).toEqual({
      x: 400,
      y: 800 - 300 - VIEWPORT_MARGIN,
    });
  });
});
