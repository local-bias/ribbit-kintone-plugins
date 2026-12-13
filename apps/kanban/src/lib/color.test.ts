import { describe, expect, it } from 'vitest';
import { getContrastTextColor, resolveSafeHexColor } from './color';

describe('color utilities', () => {
  it('有効な HEX 色を正規化し、不正な文字列は undefined を返す', () => {
    expect(resolveSafeHexColor('#abc')).toBe('#aabbcc');
    expect(resolveSafeHexColor('#3B82F6')).toBe('#3b82f6');
    expect(resolveSafeHexColor('#0000001a')).toBe('#0000001a');
    expect(resolveSafeHexColor('javascript:alert(1)')).toBeUndefined();
    expect(resolveSafeHexColor('red')).toBeUndefined();
    expect(resolveSafeHexColor('')).toBeUndefined();
  });

  it('背景色の輝度（透過合成含む）に応じてコントラストの高い文字色を返す', () => {
    expect(getContrastTextColor('#1e293b')).toBe('#ffffff');
    expect(getContrastTextColor('#3b82f6')).toBe('#ffffff');
    expect(getContrastTextColor('#fef08a')).toBe('#0f172a');
    expect(getContrastTextColor('#ffffff')).toBe('#0f172a');
    // 透過度の高い黒は明るい背景上で薄く見えるため暗色文字を返す
    expect(getContrastTextColor('#0000001a')).toBe('#0f172a');
    expect(getContrastTextColor('#000000e6')).toBe('#ffffff');
    expect(getContrastTextColor('invalid')).toBe('#ffffff');
  });
});
