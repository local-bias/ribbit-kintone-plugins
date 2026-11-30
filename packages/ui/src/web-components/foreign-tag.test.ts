// 無関係なスクリプトが、このライブラリのタグ名を先に登録してしまった場合。
// 黙って何も出ない状態にせず、警告を出し、その要素をページに差し込まない。

import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIALOG_TAG, TOAST_TAG } from './version';

afterEach(() => vi.restoreAllMocks());

describe('タグを無関係な要素に先取りされている', () => {
  it('警告を1回だけ出し、要素を body に差し込まない', async () => {
    customElements.define(DIALOG_TAG, class extends HTMLElement {});
    customElements.define(TOAST_TAG, class extends HTMLElement {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { dialog, toast } = await import('./index');
    dialog.showLoading();
    dialog.hide();
    toast.info('a');
    toast.info('b');

    expect(document.querySelector(DIALOG_TAG)).toBeNull();
    expect(document.querySelector(TOAST_TAG)).toBeNull();
    const messages = warn.mock.calls.map((c) => String(c[0]));
    expect(messages.filter((m) => m.includes(`<${DIALOG_TAG}>`))).toHaveLength(1);
    expect(messages.filter((m) => m.includes(`<${TOAST_TAG}>`))).toHaveLength(1);
  });
});
