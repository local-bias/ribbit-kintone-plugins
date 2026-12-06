import { describe, expect, it } from 'vitest';
import { escapeQueryValue } from './kintone-query';

describe('escapeQueryValue', () => {
  it('バックスラッシュとダブルクォートを正しくエスケープする', () => {
    expect(escapeQueryValue('plain')).toBe('plain');
    expect(escapeQueryValue('a"b')).toBe('a\\"b');
    expect(escapeQueryValue('a\\b')).toBe('a\\\\b');
    expect(escapeQueryValue('a\\"b')).toBe('a\\\\\\"b');
    expect(escapeQueryValue('""\\\\')).toBe('\\"\\"\\\\\\\\');
  });
});
