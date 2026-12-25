import { lazyStyleSheet } from '@repo/design-system/shadow';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';

const getSheet = lazyStyleSheet(desktopShadowCss);

export const getDesktopShadowStyleSheets = (): CSSStyleSheet[] => [getSheet()];
