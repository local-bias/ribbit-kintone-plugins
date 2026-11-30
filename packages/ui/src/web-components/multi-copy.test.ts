// 別々にバンドルされた2つのコピーが同じページに載った状況を、モジュールの読み直しで再現する。
// vi.resetModules() 後の import はモジュール変数を作り直すので、別バンドルのコピーと同じになる
// (カスタム要素のレジストリと globalThis はページに1つのまま)。

import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIALOG_TAG, TOAST_TAG } from './version';

type Copy = typeof import('./index');

async function loadCopy(): Promise<Copy> {
  vi.resetModules();
  return import('./index');
}

const tick = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.overflow = '';
});

describe('dialog: 2つのコピー', () => {
  it('どちらの要素も先に読まれたコピーの要素クラスで動き、警告は出ない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = await loadCopy();
    const b = await loadCopy();

    a.dialog.showLoading('A');
    b.dialog.showLoading('B');
    await tick();

    const els = [...document.querySelectorAll(DIALOG_TAG)];
    expect(els).toHaveLength(2);
    expect(els.every((el) => el instanceof a.OverlayDialog)).toBe(true);
    // Lit 自身の dev mode 通知は数えない — このライブラリの警告だけを見る
    const ours = warn.mock.calls.filter((c) => String(c[0]).includes('@repo/ui/web-components'));
    expect(ours).toEqual([]);

    a.dialog.hide();
    b.dialog.hide();
    warn.mockRestore();
  });

  it.each([
    ['A → B の順に閉じる', ['a', 'b']],
    ['B → A の順に閉じる', ['b', 'a']],
  ])(
    '重ねて開いたあと %s: 片方が開いている間はロックが続き、両方閉じれば戻る',
    async (_, order) => {
      const copies = { a: await loadCopy(), b: await loadCopy() };
      copies.a.dialog.showLoading();
      copies.b.dialog.showLoading();
      await tick();

      copies[order[0] as 'a' | 'b'].dialog.hide();
      await tick();
      expect(document.documentElement.style.overflow).toBe('hidden');

      copies[order[1] as 'a' | 'b'].dialog.hide();
      await tick();
      expect(document.documentElement.style.overflow).toBe('');
    }
  );
});

describe('toast: 2つのコピー', () => {
  it('コンテナは1つだけで、両方のトーストが同じ列に並ぶ', async () => {
    const a = await loadCopy();
    const b = await loadCopy();

    a.toast.info('A のトースト');
    b.toast.info('B のトースト');
    const hosts = document.querySelectorAll(TOAST_TAG);
    await (hosts[0] as InstanceType<Copy['ToastContainer']>).updateComplete;

    expect(hosts).toHaveLength(1);
    const messages = [...(hosts[0]?.shadowRoot?.querySelectorAll('.toast-message') ?? [])].map(
      (n) => n.textContent
    );
    expect(messages).toEqual(['A のトースト', 'B のトースト']);
  });

  it('共有コンテナが取り除かれても、次の呼び出しで作り直して繋ぎ直す', async () => {
    const a = await loadCopy();
    const b = await loadCopy();
    a.toast.info('1');
    b.toast.info('2');
    document.querySelector(TOAST_TAG)!.remove();

    b.toast.info('3');
    a.toast.info('4');
    const hosts = document.querySelectorAll(TOAST_TAG);
    await (hosts[0] as InstanceType<Copy['ToastContainer']>).updateComplete;

    expect(hosts).toHaveLength(1);
    const messages = [...(hosts[0]?.shadowRoot?.querySelectorAll('.toast-message') ?? [])].map(
      (n) => n.textContent
    );
    // 取り除かれる前のトーストも、まだ消えていなければ両コピーぶん描かれる
    expect(messages).toEqual(['1', '2', '3', '4']);
  });
});
