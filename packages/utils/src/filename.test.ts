import { describe, expect, it } from 'vitest';
import { sanitizeFilename } from './filename';

describe('sanitizeFilename', () => {
  it('禁止文字をアンダースコアへ置換し前後空白を除去する', () => {
    expect(sanitizeFilename(' 売上:2026/01*レポート?.csv ')).toBe('売上_2026_01_レポート_.csv');
  });

  it('空結果時に fallback を返す', () => {
    expect(sanitizeFilename('   ', { fallback: 'export' })).toBe('export');
  });

  it('stripControlChars 指定時に制御文字も置換する', () => {
    expect(sanitizeFilename('a\u0000b\nc', { stripControlChars: true })).toBe('a_b_c');
  });
});
