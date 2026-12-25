import { DEFAULT_COLOR } from './constants';

const SAFE_HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/**
 * CSS に安全に埋め込める HEX カラー形式のみを許可し、不正値はデフォルト色へフォールバックします
 */
export const sanitizeColor = (
  value: string | null | undefined,
  fallback: string = DEFAULT_COLOR
): string => {
  if (!value) {
    return fallback;
  }
  const trimmed = value.trim();
  return SAFE_HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
};
