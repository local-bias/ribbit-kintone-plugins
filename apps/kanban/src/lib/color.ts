import { normalizeHexColor } from '@repo/design-system';

/**
 * ユーザー設定の HEX 色を検証・正規化する。不正な値なら undefined を返す。
 */
export function resolveSafeHexColor(color: string | undefined): string | undefined {
  if (!color) {
    return undefined;
  }
  return normalizeHexColor(color);
}

/**
 * ユーザー設定の HEX 背景色に対して視認性の高い文字色を返す。
 * 4桁・8桁のアルファ付き HEX は白背景（255）との合成結果から輝度を算出する。
 */
export function getContrastTextColor(hex: string): '#0f172a' | '#ffffff' {
  const normalized = normalizeHexColor(hex);
  if (!normalized) {
    return '#ffffff';
  }
  const rawR = Number.parseInt(normalized.slice(1, 3), 16);
  const rawG = Number.parseInt(normalized.slice(3, 5), 16);
  const rawB = Number.parseInt(normalized.slice(5, 7), 16);
  const alpha = normalized.length === 9 ? Number.parseInt(normalized.slice(7, 9), 16) / 255 : 1;
  const r = rawR * alpha + 255 * (1 - alpha);
  const g = rawG * alpha + 255 * (1 - alpha);
  const b = rawB * alpha + 255 * (1 - alpha);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}
