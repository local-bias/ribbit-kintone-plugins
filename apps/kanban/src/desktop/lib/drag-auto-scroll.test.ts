import { describe, expect, it } from 'vitest';
import { getEdgeScrollSpeed } from './drag-auto-scroll';

describe('getEdgeScrollSpeed', () => {
  it('端から離れているときはスクロールしない', () => {
    expect(getEdgeScrollSpeed(500, 0, 1000)).toBe(0);
  });

  it('始端に近づくほど速く、手前方向へスクロールする', () => {
    const far = getEdgeScrollSpeed(60, 0, 1000);
    const near = getEdgeScrollSpeed(10, 0, 1000);
    expect(far).toBeLessThan(0);
    expect(near).toBeLessThan(far);
  });

  it('終端に近づくほど速く、奥方向へスクロールする', () => {
    const far = getEdgeScrollSpeed(940, 0, 1000);
    const near = getEdgeScrollSpeed(990, 0, 1000);
    expect(far).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(far);
  });

  it('端を越えても最高速度を超えない', () => {
    expect(getEdgeScrollSpeed(1200, 0, 1000)).toBe(getEdgeScrollSpeed(1000, 0, 1000));
  });

  it('領域が狭くても中央ではスクロールしない', () => {
    expect(getEdgeScrollSpeed(50, 0, 100)).toBe(0);
  });
});
