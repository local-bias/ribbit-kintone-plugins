import { lazyStyleSheet } from '@repo/shadow-dom';
import desktopCss from '../styles/desktop.css?inline';

/**
 * 一覧の Shadow Root に入れる Tailwind（rad: 接頭辞のユーティリティと .🐸 の preflight）。
 * Shadow Root で使える形への変換は postcss.config.mjs で行う。
 */
const getDesktopStyleSheet = lazyStyleSheet(desktopCss);

/** 一覧の Shadow Root に、共通のスタイルシートに加えて入れるスタイルシート */
export const getDesktopStyleSheets = (): CSSStyleSheet[] => [getDesktopStyleSheet()];
