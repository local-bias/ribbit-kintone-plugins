import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineElement, ensureLibraryElement, isLibraryElement } from './define-element';
import { VERSION } from './version';

let seq = 0;
const uniqueTag = () => `test-define-${++seq}`;

afterEach(() => vi.restoreAllMocks());

describe('defineElement', () => {
  it('未登録のタグを登録する', () => {
    const tag = uniqueTag();
    class A extends HTMLElement {}
    defineElement(tag, A);

    expect(customElements.get(tag)).toBe(A);
    expect(isLibraryElement(document.createElement(tag))).toBe(true);
  });

  it('同じバージョンの別コピーが先に登録していれば、黙ってそちらを使う', () => {
    const tag = uniqueTag();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    class First extends HTMLElement {}
    class Second extends HTMLElement {}
    defineElement(tag, First);
    defineElement(tag, Second);

    expect(customElements.get(tag)).toBe(First);
    expect(warn).not.toHaveBeenCalled();
  });

  it('別バージョンのコピーが先に登録していれば、両方のバージョンを示して一度だけ警告する', () => {
    const tag = uniqueTag();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    class Older extends HTMLElement {}
    // 先に読み込まれた古いコピーの要素クラス (印のバージョンだけが違う)
    Object.defineProperty(Older, Symbol.for('@konomi-app/ui:element'), { value: '8.0.0-old' });
    customElements.define(tag, Older);

    defineElement(tag, class Newer extends HTMLElement {});
    defineElement(tag, class Newer2 extends HTMLElement {});

    expect(customElements.get(tag)).toBe(Older);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('8.0.0-old');
    expect(warn.mock.calls[0]?.[0]).toContain(VERSION);
  });

  it('無関係な要素がタグを占有していたら一度だけ警告する', () => {
    const tag = uniqueTag();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    customElements.define(tag, class Foreign extends HTMLElement {});

    defineElement(tag, class Mine extends HTMLElement {});
    defineElement(tag, class Mine2 extends HTMLElement {});
    const el = document.createElement(tag);
    expect(ensureLibraryElement(el, tag)).toBe(false);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(`<${tag}>`);
  });
});
