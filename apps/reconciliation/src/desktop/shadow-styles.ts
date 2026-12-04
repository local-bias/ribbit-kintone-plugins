import { lazyStyleSheet } from '@repo/shadow-dom';
import sonnerCss from 'sonner/dist/styles.css?inline';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';

const getDesktopTailwindStyleSheet = lazyStyleSheet(desktopShadowCss);
const getSonnerStyleSheet = lazyStyleSheet(sonnerCss);
const getSonnerOverrideStyleSheet = lazyStyleSheet(
  '[data-sonner-toaster] { font-family: inherit; }'
);

export const getDesktopStyleSheets = (): CSSStyleSheet[] => [
  getDesktopTailwindStyleSheet(),
  getSonnerStyleSheet(),
  getSonnerOverrideStyleSheet(),
];
