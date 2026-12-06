import { describe, expect, it } from 'vitest';
import { getSortedOptions } from './kintone-field';

describe('getSortedOptions', () => {
  it('index の数値昇順でオプションを並び替える', () => {
    const result = getSortedOptions({
      c: { label: 'C', index: '10' },
      a: { label: 'A', index: '2' },
      b: { label: 'B', index: '0' },
    });
    expect(result).toEqual([
      { label: 'B', index: '0' },
      { label: 'A', index: '2' },
      { label: 'C', index: '10' },
    ]);
  });

  it('index が数値でない要素は末尾へ寄せ、正常な数値要素同士の並び順を壊さない', () => {
    const result = getSortedOptions({
      c: { label: 'C', index: '10' },
      invalid: { label: 'Invalid', index: 'invalid' },
      a: { label: 'A', index: '2' },
      b: { label: 'B', index: '1' },
    });
    expect(result).toEqual([
      { label: 'B', index: '1' },
      { label: 'A', index: '2' },
      { label: 'C', index: '10' },
      { label: 'Invalid', index: 'invalid' },
    ]);
  });
});
