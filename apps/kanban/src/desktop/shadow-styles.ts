import { lazyStyleSheet } from '@repo/shadow-dom';
import sonnerCss from 'sonner/dist/styles.css?inline';

/**
 * sonner（トースト通知）のスタイル。
 * sonner は自身の CSS を document.head に入れるため、Shadow Root の中のトーストには当たらない。
 * 同じ CSS を Shadow Root に入れる。
 */
const getSonnerStyleSheet = lazyStyleSheet(sonnerCss);

/**
 * sonner の CSS は独自のフォントを指定するため、周囲（kintone の画面）のフォントに戻す。
 * sonner の CSS より後ろに入れ、同じセレクタで上書きする。
 */
const getSonnerOverrideStyleSheet = lazyStyleSheet(
  '[data-sonner-toaster] { font-family: inherit; }'
);

/** カンバンボードの Shadow Root に、共通のスタイルシートに加えて入れるスタイルシート */
export const getKanbanStyleSheets = (): CSSStyleSheet[] => [
  getSonnerStyleSheet(),
  getSonnerOverrideStyleSheet(),
];
