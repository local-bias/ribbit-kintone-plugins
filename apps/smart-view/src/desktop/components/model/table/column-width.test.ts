import { describe, expect, test } from 'vitest';
import { hasCustomWidth, toSafeWidth } from './column-width';

describe('toSafeWidth', () => {
  test.each([
    [120, 120],
    [0, 0],
    [-1, 0],
    [Number.POSITIVE_INFINITY, 0],
    [Number.NaN, 0],
  ])('%s → %s', (width, expected) => {
    expect(toSafeWidth(width)).toBe(expected);
  });
});

describe('hasCustomWidth', () => {
  test('正の有限値のみ列幅指定ありとみなす', () => {
    expect(hasCustomWidth(1)).toBe(true);
    expect(hasCustomWidth(0)).toBe(false);
    expect(hasCustomWidth(-10)).toBe(false);
    expect(hasCustomWidth(Number.POSITIVE_INFINITY)).toBe(false);
  });
});
