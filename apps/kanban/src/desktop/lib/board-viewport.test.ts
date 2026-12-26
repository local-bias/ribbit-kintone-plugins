import { describe, expect, it } from 'vitest';
import { calculateBoardSize } from './board-viewport';

const viewport = { viewportWidth: 1366, viewportHeight: 900, headerHeight: 48 };

describe('calculateBoardSize', () => {
  it('ボードの上端から画面下端までの残りの高さに収める', () => {
    expect(calculateBoardSize({ ...viewport, top: 250, left: 0 })).toEqual({
      height: 634,
      maxWidth: 1366,
    });
  });

  it('残りの高さが足りないときは、固定ヘッダーを除いた画面1枚分の高さにする', () => {
    expect(calculateBoardSize({ ...viewport, top: 700, left: 0 }).height).toBe(836);
  });

  it('画面が極端に低くても最低限の高さを確保する', () => {
    expect(calculateBoardSize({ ...viewport, viewportHeight: 300, top: 250, left: 0 }).height).toBe(
      320
    );
  });

  it('ボードの左端から画面右端までを最大幅にする', () => {
    expect(calculateBoardSize({ ...viewport, top: 250, left: 200 }).maxWidth).toBe(1166);
  });

  it('左端が画面外にある場合も負の幅にしない', () => {
    expect(calculateBoardSize({ ...viewport, top: 250, left: 2000 }).maxWidth).toBe(0);
  });
});
