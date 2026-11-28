import { describe, expect, it } from 'vitest';
import { getNextIndex } from './navigation';

describe('getNextIndex', () => {
  it('何も選ばれていないとき、ArrowDown は先頭、ArrowUp は末尾を選ぶ', () => {
    expect(getNextIndex(-1, 3, 'ArrowDown')).toBe(0);
    expect(getNextIndex(-1, 3, 'ArrowUp')).toBe(2);
  });

  it('ArrowDown / ArrowUp で1つずつ移動し、端では止まる', () => {
    expect(getNextIndex(0, 3, 'ArrowDown')).toBe(1);
    expect(getNextIndex(2, 3, 'ArrowDown')).toBe(2);
    expect(getNextIndex(1, 3, 'ArrowUp')).toBe(0);
    expect(getNextIndex(0, 3, 'ArrowUp')).toBe(0);
  });

  it('Home は先頭、End は末尾を選ぶ', () => {
    expect(getNextIndex(1, 3, 'Home')).toBe(0);
    expect(getNextIndex(1, 3, 'End')).toBe(2);
  });

  it('項目がないとき、または移動のキーでないときは null を返す', () => {
    expect(getNextIndex(-1, 0, 'ArrowDown')).toBeNull();
    expect(getNextIndex(0, 3, 'a')).toBeNull();
  });
});
