import { createStyleSheet } from '@repo/design-system/shadow';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';

let cachedSheets: CSSStyleSheet[] | null = null;

export const getDesktopShadowStyleSheets = (): CSSStyleSheet[] => {
  if (!cachedSheets) {
    cachedSheets = [createStyleSheet(desktopShadowCss)];
  }
  return cachedSheets;
};
