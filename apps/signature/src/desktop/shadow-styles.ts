import { lazyStyleSheet } from '@repo/shadow-dom';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';

const getDesktopTailwindStyleSheet = lazyStyleSheet(desktopShadowCss);

export const getDesktopShadowStyleSheets = (): CSSStyleSheet[] => [getDesktopTailwindStyleSheet()];
