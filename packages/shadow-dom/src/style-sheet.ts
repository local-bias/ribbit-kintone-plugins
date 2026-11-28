/// <reference path="./inline-css.d.ts" />
import baseCss from './base.css?inline';

/**
 * CSS の文字列から、Shadow Root の adoptedStyleSheets に入れられるスタイルシートを作る。
 */
export function createStyleSheet(cssText: string): CSSStyleSheet {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(cssText);
  return sheet;
}

/**
 * 初めて呼ばれたときにスタイルシートを作り、以降は同じインスタンスを返す関数を返す。
 *
 * モジュールの読み込み時に CSSStyleSheet を作らずに済むため、
 * DOM のない環境（Node のテストなど）でも import できる。
 */
export function lazyStyleSheet(cssText: string): () => CSSStyleSheet {
  let sheet: CSSStyleSheet | undefined;
  return () => {
    sheet ??= createStyleSheet(cssText);
    return sheet;
  };
}

/** すべての Shadow Root に共通で入れるスタイルシート（ホスト要素のリセットと基本スタイル） */
export const getBaseStyleSheet: () => CSSStyleSheet = lazyStyleSheet(baseCss);
