import { describe, expect, it } from 'vitest';
import baseCss from './base.css?inline';
import { createStyleSheet, getBaseStyleSheet, lazyStyleSheet } from './style-sheet';

const cssTextOf = (sheet: CSSStyleSheet): string =>
  Array.from(sheet.cssRules)
    .map((rule) => rule.cssText)
    .join('\n');

describe('createStyleSheet', () => {
  it('CSS 文字列から CSSStyleSheet を作る', () => {
    const sheet = createStyleSheet('.a { color: red; }');

    expect(sheet).toBeInstanceOf(CSSStyleSheet);
    expect(cssTextOf(sheet)).toContain('.a');
  });
});

describe('lazyStyleSheet', () => {
  it('初回の呼び出しで作り、2回目以降は同じインスタンスを返す', () => {
    const getSheet = lazyStyleSheet('.a { color: red; }');

    expect(getSheet()).toBe(getSheet());
  });
});

describe('getBaseStyleSheet', () => {
  it('同じインスタンスを返す', () => {
    expect(getBaseStyleSheet()).toBe(getBaseStyleSheet());
  });
});

// happy-dom は @layer の中の規則を読み飛ばすため、CSSStyleSheet ではなく CSS の文字列を検証する
describe('base.css', () => {
  it('ホスト要素を !important でリセットする', () => {
    expect(baseCss).toMatch(/:host\s*{[^}]*all:\s*initial\s*!important/);
  });

  it('祖先の visibility と pointer-events は受け継ぐ', () => {
    expect(baseCss).toMatch(/visibility:\s*inherit\s*!important/);
    expect(baseCss).toMatch(/pointer-events:\s*inherit\s*!important/);
  });

  it('アプリ本体とポータルの両方に基本スタイルを当てる', () => {
    expect(baseCss).toMatch(/\.rb-root,\s*\.rb-portal\s*{/);
  });

  it('rem を使わない', () => {
    expect(baseCss).not.toMatch(/\d+(\.\d+)?rem\b/);
  });

  it('.rb-root に container-type を付けない（position: fixed の基準が変わるため）', () => {
    expect(baseCss).not.toMatch(/^\s*container-type:/m);
  });
});
