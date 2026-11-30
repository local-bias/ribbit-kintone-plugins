import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DialogController } from './controller';
import { openModalCount } from './modal-stack';
import type { OverlayDialog } from './overlay-dialog';
import { scrollLockCount } from './scroll-lock';
import { installPopoverStub } from './test-utils';
import { TOP_LAYER_EVENT } from './top-layer';
import { DIALOG_TAG } from './version';
import './overlay-dialog';

/** controller を渡さずに DOM へ挿す (フレームワークが後からプロパティを入れる場合を模す)。 */
async function mountBare(): Promise<OverlayDialog> {
  const el = document.createElement(DIALOG_TAG) as OverlayDialog;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const backdropOf = (el: OverlayDialog) => el.renderRoot.querySelector<HTMLElement>('.backdrop')!;
const isOpen = (el: OverlayDialog) => backdropOf(el).hasAttribute('data-open');

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.overflow = '';
  expect(scrollLockCount()).toBe(0);
  expect(openModalCount()).toBe(0);
});

// ═══════════════════════════════════════════════════════════════
// controller の後付け・差し替え
// ═══════════════════════════════════════════════════════════════

describe('controller binding', () => {
  it('controller なしでも例外を出さずに閉じた状態で描画する', async () => {
    const el = await mountBare();

    expect(isOpen(el)).toBe(false);
    // 既定の文言にフォールバックしている (accessible name が空にならない)
    expect(el.renderRoot.querySelector('.card')!.getAttribute('aria-label')).toBeTruthy();
  });

  it('接続後に渡した controller にも追随する', async () => {
    const el = await mountBare();
    const controller = new DialogController();

    el.controller = controller;
    await el.updateComplete;
    controller.showLoading('後付け');
    await el.updateComplete;

    expect(isOpen(el)).toBe(true);
    controller.hide();
  });

  it('既に開いている controller を後から渡すと、開いた状態を採ってロックする', async () => {
    const el = await mountBare();
    const controller = new DialogController();
    controller.alert('先に開く');

    el.controller = controller;
    await el.updateComplete;

    expect(isOpen(el)).toBe(true);
    expect(document.documentElement.style.overflow).toBe('hidden');
    controller.hide();
  });

  it('差し替えると古い controller の通知は届かなくなる', async () => {
    const el = await mountBare();
    const first = new DialogController();
    const second = new DialogController();
    el.controller = first;
    await el.updateComplete;

    el.controller = second;
    await el.updateComplete;
    first.showLoading('古い方');
    await el.updateComplete;

    expect(isOpen(el)).toBe(false);
  });

  it('開いている controller から閉じた controller へ差し替えると、閉じる遷移になる', async () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();

    const el = await mountBare();
    const open = new DialogController();
    el.controller = open;
    await el.updateComplete;
    open.alert('開いている');
    await el.updateComplete;
    expect(scrollLockCount()).toBe(1);

    el.controller = new DialogController();
    await el.updateComplete;

    expect(isOpen(el)).toBe(false);
    expect(scrollLockCount()).toBe(0);
    // 閉じる遷移なので、開く前のフォーカス位置へ戻る
    expect(document.activeElement).toBe(opener);
  });

  it('controller を外すと閉じた扱いになり、ロックを返す', async () => {
    const el = await mountBare();
    const controller = new DialogController();
    el.controller = controller;
    await el.updateComplete;
    controller.showLoading();
    await el.updateComplete;

    el.controller = undefined;
    await el.updateComplete;

    expect(isOpen(el)).toBe(false);
    expect(scrollLockCount()).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════
// トップレイヤー (Popover API)
// ═══════════════════════════════════════════════════════════════

describe('top layer', () => {
  let stub: ReturnType<typeof installPopoverStub>;
  let controller: DialogController;
  let el: OverlayDialog;

  beforeEach(async () => {
    stub = installPopoverStub();
    controller = new DialogController();
    el = await mountBare();
    el.controller = controller;
    await el.updateComplete;
  });

  afterEach(() => stub.restore());

  it('backdrop は popover="manual" (周囲を inert にしない)', () => {
    expect(backdropOf(el).getAttribute('popover')).toBe('manual');
  });

  it('開いている間と閉じるフェードの間だけトップレイヤーに載る', async () => {
    vi.useFakeTimers();
    expect(stub.order).toEqual([]);

    controller.showLoading();
    await el.updateComplete;
    expect(stub.order).toEqual([backdropOf(el)]);

    controller.hide();
    await el.updateComplete;
    // フェード中はまだ載っている (降ろすと z-index の高いページ要素に隠れる)
    expect(stub.order).toEqual([backdropOf(el)]);

    vi.advanceTimersByTime(400);
    expect(stub.order).toEqual([]);
    vi.useRealTimers();
  });

  it('閉じるフェード中に開き直すと、降ろされずに最前面へ載せ直す', async () => {
    vi.useFakeTimers();
    const other = new DialogController();
    const otherEl = await mountBare();
    otherEl.controller = other;
    await otherEl.updateComplete;

    controller.showLoading('1枚目');
    await el.updateComplete;
    controller.hide();
    other.showLoading('2枚目'); // フェード中に別のダイアログが上に載る
    await otherEl.updateComplete;
    controller.showLoading('1枚目をもう一度');
    await el.updateComplete;
    vi.advanceTimersByTime(400);

    expect(stub.order).toEqual([backdropOf(otherEl), backdropOf(el)]);
    controller.hide();
    other.hide();
    vi.advanceTimersByTime(400);
    vi.useRealTimers();
  });

  it('本文の差し替えでは載せ直さない (トップレイヤーの順序が変わらない)', async () => {
    let raised = 0;
    const onRaise = () => raised++;
    document.addEventListener(TOP_LAYER_EVENT, onRaise);

    controller.showLoading();
    await el.updateComplete;
    controller.alert('差し替え');
    await el.updateComplete;

    document.removeEventListener(TOP_LAYER_EVENT, onRaise);
    expect(raised).toBe(1);
    controller.hide();
  });

  it('後から開いたダイアログほど上に載る', async () => {
    const other = new DialogController();
    const otherEl = await mountBare();
    otherEl.controller = other;
    await otherEl.updateComplete;

    controller.showLoading('1枚目');
    other.showLoading('2枚目');
    await el.updateComplete;
    await otherEl.updateComplete;

    expect(stub.order).toEqual([backdropOf(el), backdropOf(otherEl)]);
    controller.hide();
    other.hide();
  });

  it('描画前に開いていた controller でも、初回描画のあとに載る', async () => {
    const early = new DialogController();
    early.showLoading('先に開く');
    const fresh = document.createElement(DIALOG_TAG) as OverlayDialog;
    fresh.controller = early;
    document.body.appendChild(fresh);
    await fresh.updateComplete;

    expect(stub.order).toContain(backdropOf(fresh));
    early.hide();
  });
});

// ═══════════════════════════════════════════════════════════════
// 重なったダイアログのフォーカス (ページ全体の積み)
// ═══════════════════════════════════════════════════════════════

describe('stacked dialogs', () => {
  const deepActive = () => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    return el;
  };

  async function openPair() {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();

    const lower = new DialogController();
    const lowerEl = await mountBare();
    lowerEl.controller = lower;
    lower.showLoading('下');
    await lowerEl.updateComplete;

    const upper = new DialogController();
    const upperEl = await mountBare();
    upperEl.controller = upper;
    upper.confirm('上');
    await upperEl.updateComplete;
    return { opener, lower, lowerEl, upper, upperEl };
  }

  it('下のダイアログが先に閉じても、上のダイアログからフォーカスを奪わない', async () => {
    const { lower, upper, upperEl } = await openPair();
    expect(upperEl.renderRoot.contains(deepActive())).toBe(true);

    lower.hide();
    await upperEl.updateComplete;

    expect(upperEl.renderRoot.contains(deepActive())).toBe(true);
    upper.hide();
  });

  it('上が閉じると下へ、下が閉じたあとなら開く前の位置へ戻る', async () => {
    const { opener, lower, lowerEl, upper } = await openPair();

    upper.hide();
    expect(lowerEl.renderRoot.contains(deepActive())).toBe(true);
    lower.hide();
    expect(deepActive()).toBe(opener);
  });

  it('下が先に閉じたら、その戻り先を上が引き継ぐ (閉じた下の中へは戻さない)', async () => {
    const { opener, lower, upper } = await openPair();

    lower.hide();
    upper.hide();

    expect(deepActive()).toBe(opener);
  });

  it('下のダイアログの本文が差し替わっても、上のダイアログからフォーカスを奪わない', async () => {
    const { lower, lowerEl, upper, upperEl } = await openPair();

    lower.alert('下の結果表示'); // loading → alert (dialogType が変わる)
    await lowerEl.updateComplete;

    expect(upperEl.renderRoot.contains(deepActive())).toBe(true);
    // 上が閉じれば、下 (今は alert) のカードへ戻る
    upper.hide();
    expect(lowerEl.renderRoot.contains(deepActive())).toBe(true);
    lower.hide();
  });

  it('開いたまま取り外された要素は積みから抜ける', async () => {
    const { lower, lowerEl, upper } = await openPair();

    lowerEl.remove();
    expect(openModalCount()).toBe(1);
    upper.hide();
    lower.hide();
  });
});
