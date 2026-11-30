import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installPopoverStub } from '../test-utils';
import { TOP_LAYER_EVENT } from '../top-layer';
import { TOAST_TAG } from '../version';
import { ToastController } from './controller';
import type { ToastContainer } from './toast-container';
import './toast-container';

async function mount(controller?: ToastController): Promise<ToastContainer> {
  const el = document.createElement(TOAST_TAG) as ToastContainer;
  if (controller) el.controller = controller;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const messages = (el: ToastContainer) =>
  [...el.renderRoot.querySelectorAll('.toast-message')].map((n) => n.textContent);
const columns = (el: ToastContainer) =>
  [...el.renderRoot.querySelectorAll('.container')].map((c) => c.getAttribute('data-position'));

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

// ═══════════════════════════════════════════════════════════════
// 複数のコントローラー (= 同じページに載った複数のコピー)
// ═══════════════════════════════════════════════════════════════

describe('attachController', () => {
  it('繋いだコントローラーのトーストも同じ列に、表示順で混ざる', async () => {
    const a = new ToastController();
    const b = new ToastController();
    const el = await mount(a);
    el.attachController(b);

    a.info('a1');
    b.info('b1');
    a.info('a2');
    await el.updateComplete;

    expect(columns(el)).toEqual(['bottom-right']);
    expect(messages(el)).toEqual(['a1', 'b1', 'a2']);
  });

  it('同じ id (toast-1) が重なっても別のトーストとして描く', async () => {
    const a = new ToastController();
    const b = new ToastController();
    const el = await mount(a);
    el.attachController(b);

    a.info('a');
    b.info('b');
    await el.updateComplete;

    expect(el.renderRoot.querySelectorAll('.toast-card')).toHaveLength(2);
  });

  it('位置はコントローラーごとの設定で、違う位置は別の列になる', async () => {
    const a = new ToastController();
    const b = new ToastController();
    b.configure({ position: 'top-center' });
    const el = await mount(a);
    el.attachController(b);
    await el.updateComplete;

    expect(columns(el)).toEqual(['bottom-right', 'top-center']);
  });

  it('閉じるボタンは、そのトーストのコントローラーに届く', async () => {
    const a = new ToastController();
    const b = new ToastController();
    const el = await mount(a);
    el.attachController(b);
    const id = b.info('b', { duration: 0 });
    const dismiss = vi.spyOn(b, 'dismiss');
    await el.updateComplete;

    el.renderRoot.querySelector<HTMLButtonElement>('.toast-close')!.click();

    expect(dismiss).toHaveBeenCalledWith(id);
  });

  it('返り値の関数で外すと、そのコントローラーのトーストは消え、通知も届かない', async () => {
    const a = new ToastController();
    const b = new ToastController();
    const el = await mount(a);
    const detach = el.attachController(b);
    b.info('b');
    await el.updateComplete;

    detach();
    b.info('b2');
    await el.updateComplete;

    expect(messages(el)).toEqual([]);
  });

  it('同じコントローラーを二度繋いでも二重に描かない', async () => {
    const a = new ToastController();
    const b = new ToastController();
    const el = await mount(a);
    el.attachController(b);
    el.attachController(b);
    el.attachController(a);

    b.info('b');
    await el.updateComplete;

    expect(messages(el)).toEqual(['b']);
  });
});

// ═══════════════════════════════════════════════════════════════
// controller の後付け
// ═══════════════════════════════════════════════════════════════

describe('controller binding', () => {
  it('controller なしでも例外を出さずに描画する', async () => {
    const el = await mount();
    expect(el.renderRoot.querySelectorAll('.toast-card')).toHaveLength(0);
  });

  it('接続後に渡した controller にも追随する', async () => {
    const el = await mount();
    const controller = new ToastController();

    el.controller = controller;
    await el.updateComplete;
    controller.info('後付け');
    await el.updateComplete;

    expect(messages(el)).toEqual(['後付け']);
  });

  it('差し替えると古い controller のトーストは消える', async () => {
    const first = new ToastController();
    first.info('古い');
    const el = await mount(first);

    el.controller = new ToastController();
    await el.updateComplete;

    expect(messages(el)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════
// ホバー / フォーカス中はタイマーを止める
// ═══════════════════════════════════════════════════════════════

describe('pause while hovered or focused', () => {
  let controller: ToastController;
  let el: ToastContainer;
  let card: HTMLElement;

  beforeEach(async () => {
    vi.useFakeTimers();
    controller = new ToastController();
    el = await mount(controller);
    controller.info('a', { duration: 1000 });
    await el.updateComplete;
    card = el.renderRoot.querySelector<HTMLElement>('.toast-card')!;
  });

  const paused = () => controller.state.items[0]?.paused;

  it('キーボードでフォーカスしている間は止まり、外れると再開する', () => {
    card.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(paused()).toBe(true);

    card.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(paused()).toBe(false);
  });

  it('カードの中でボタン間を移っても止まったまま', () => {
    const close = card.querySelector('.toast-close')!;
    card.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    card.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: close }));

    expect(paused()).toBe(true);
  });

  it('フォーカス中にホバーが外れても再開しない', () => {
    card.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    card.dispatchEvent(new MouseEvent('mouseenter'));
    card.dispatchEvent(new MouseEvent('mouseleave'));

    expect(paused()).toBe(true);
  });

  it('止まっている間は時間が経っても消えない', () => {
    card.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    vi.advanceTimersByTime(5000);

    expect(controller.state.items).toHaveLength(1);
    expect(controller.state.items[0]?.dismissing).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════
// トップレイヤー
// ═══════════════════════════════════════════════════════════════

describe('top layer', () => {
  let stub: ReturnType<typeof installPopoverStub>;
  beforeEach(() => (stub = installPopoverStub()));
  afterEach(() => stub.restore());

  it('列は popover="manual"', async () => {
    const el = await mount(new ToastController());
    expect(el.renderRoot.querySelector('.container')!.getAttribute('popover')).toBe('manual');
  });

  it('新しいトーストが出ると最前面に載り直す (先に開いたダイアログより上)', async () => {
    const controller = new ToastController();
    const el = await mount(controller);
    const dialogLayer = document.createElement('div');
    document.body.appendChild(dialogLayer);

    controller.info('a');
    await el.updateComplete;
    stub.order.push(dialogLayer); // ダイアログが後から載った
    controller.info('b');
    await el.updateComplete;

    expect(stub.order[stub.order.length - 1]).toBe(el.renderRoot.querySelector('.container'));
  });

  it('ダイアログがトップレイヤーに載った知らせで、トーストが上に戻る', async () => {
    const controller = new ToastController();
    const el = await mount(controller);
    controller.info('a');
    await el.updateComplete;
    const dialogLayer = document.createElement('div');
    document.body.appendChild(dialogLayer);
    stub.order.push(dialogLayer);

    document.dispatchEvent(new Event(TOP_LAYER_EVENT));

    expect(stub.order[stub.order.length - 1]).toBe(el.renderRoot.querySelector('.container'));
  });

  it('切断後は知らせを聞かない', async () => {
    const el = await mount(new ToastController());
    el.remove();
    const before = [...stub.order];

    expect(() => document.dispatchEvent(new Event(TOP_LAYER_EVENT))).not.toThrow();
    expect(stub.order).toEqual(before);
  });

  it('列が作り直されても (位置の変更) トップレイヤーに載る', async () => {
    const controller = new ToastController();
    const el = await mount(controller);
    controller.info('a');
    await el.updateComplete;

    controller.configure({ position: 'bottom-left' });
    await el.updateComplete;

    const column = el.renderRoot.querySelector<HTMLElement>('.container')!;
    expect(column.getAttribute('data-position')).toBe('bottom-left');
    expect(stub.order).toContain(column);
  });
});

// ═══════════════════════════════════════════════════════════════
// ライブ領域: 挿入直後には文を入れない / しばらくしたら消す / 繋ぎ直しで読み直さない
// ═══════════════════════════════════════════════════════════════

describe('live region timing', () => {
  const polite = (el: ToastContainer) =>
    el.renderRoot.querySelector('[role="status"]')!.textContent;

  it('要素を作った直後のトーストは、領域が DOM に入ってから少し待って流す', async () => {
    vi.useFakeTimers();
    const controller = new ToastController();
    const el = document.createElement(TOAST_TAG) as ToastContainer;
    el.controller = controller;
    document.body.appendChild(el);
    controller.info('最初のトースト'); // シングルトンの初回 show() と同じ順序
    await el.updateComplete;

    // 領域は空のまま DOM に入る
    expect(polite(el)).toBe('');

    vi.advanceTimersByTime(150);
    await el.updateComplete;
    expect(polite(el)).toBe('最初のトースト');
  });

  it('読み上げ文はしばらくすると消える (古い文がブラウズモードで拾われない)', async () => {
    vi.useFakeTimers();
    const controller = new ToastController();
    const el = await mount(controller);
    vi.advanceTimersByTime(150);

    controller.info('一時的', { duration: 0 });
    await el.updateComplete;
    expect(polite(el)).toBe('一時的');

    vi.advanceTimersByTime(3500);
    await el.updateComplete;
    expect(polite(el)).toBe('');
  });

  it('DOM を移動して繋ぎ直しても、表示中のトーストを読み直さない', async () => {
    vi.useFakeTimers();
    const controller = new ToastController();
    const el = await mount(controller);
    vi.advanceTimersByTime(150);
    controller.info('表示中', { duration: 0 });
    await el.updateComplete;
    vi.advanceTimersByTime(3500); // 一度読み上げて、消えたあと
    await el.updateComplete;

    const holder = document.createElement('div');
    document.body.appendChild(holder);
    holder.appendChild(el);
    await el.updateComplete;
    vi.advanceTimersByTime(150);
    await el.updateComplete;

    expect(polite(el)).toBe('');
  });
});

// ═══════════════════════════════════════════════════════════════
// ホバー中 update()・リング再始動・texts 即時反映・切断後始末・Shadow DOM 戻り先
// ═══════════════════════════════════════════════════════════════

describe('update, cleanup and shadow focus restoration', () => {
  it('ホバー中の loading トーストが success へ遷移しても、ホバーを外すまで消えない', async () => {
    vi.useFakeTimers();
    const controller = new ToastController();
    const el = await mount(controller);

    const id = controller.loading('送信中');
    await el.updateComplete;
    const card = el.renderRoot.querySelector('.toast-card')!;

    card.dispatchEvent(new MouseEvent('mouseenter'));
    controller.update(id, { type: 'success', message: '完了', duration: 1000 });
    await el.updateComplete;

    expect(controller.state.items[0]?.paused).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(controller.state.items[0]?.dismissing).toBe(false);

    card.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(1000);
    expect(controller.state.items[0]?.dismissing).toBe(true);
  });

  it('duration を更新するとタイマーリング SVG が作り直されアニメーションが再始動する', async () => {
    const controller = new ToastController();
    const el = await mount(controller);

    const id = controller.info('a', { duration: 1000 });
    await el.updateComplete;
    const beforeRing = el.renderRoot.querySelector('.toast-timer-ring')!;

    controller.update(id, { message: 'b' });
    await el.updateComplete;
    expect(el.renderRoot.querySelector('.toast-timer-ring')).toBe(beforeRing);

    controller.update(id, { duration: 3000 });
    await el.updateComplete;
    const afterRing = el.renderRoot.querySelector('.toast-timer-ring')!;
    expect(afterRing).not.toBe(beforeRing);
  });

  it('configure({ texts }) のみ変更しても既存コンテナの aria-label が即時更新される', async () => {
    const controller = new ToastController();
    const el = await mount(controller);
    controller.info('hello', { duration: 0 });
    await el.updateComplete;

    controller.configure({ texts: { regionLabel: 'Notifications', closeLabel: 'Close' } });
    await el.updateComplete;

    expect(el.renderRoot.querySelector('.container')!.getAttribute('aria-label')).toBe(
      'Notifications'
    );
    expect(el.renderRoot.querySelector('.toast-close')!.getAttribute('aria-label')).toBe('Close');
  });

  it('要素切断時にホバーで止めていたタイマーを再開し、ライブ領域のクリアタイマーも掃除する', async () => {
    vi.useFakeTimers();
    const controller = new ToastController();
    const el = await mount(controller);
    vi.advanceTimersByTime(150);

    controller.info('a', { duration: 1000 });
    await el.updateComplete;
    el.renderRoot.querySelector('.toast-card')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(controller.state.items[0]?.paused).toBe(true);

    el.remove();
    expect(controller.state.items[0]?.paused).toBe(false);

    vi.advanceTimersByTime(1000 + 400);
    expect(controller.state.items).toHaveLength(0);
  });

  it('attachController() の解除時にもホバーで止めていたタイマーを再開する', async () => {
    vi.useFakeTimers();
    const primary = new ToastController();
    const secondary = new ToastController();
    const el = await mount(primary);
    const detach = el.attachController(secondary);

    secondary.info('sub', { duration: 1000 });
    await el.updateComplete;
    el.renderRoot.querySelector('.toast-card')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(secondary.state.items[0]?.paused).toBe(true);

    detach();
    expect(secondary.state.items[0]?.paused).toBe(false);

    vi.advanceTimersByTime(1000 + 400);
    expect(secondary.state.items).toHaveLength(0);
  });

  it('Shadow DOM 内のボタンからトーストへ移ってキーボードで閉じると元の内側ボタンへ戻る', async () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const innerBtn = document.createElement('button');
    innerBtn.textContent = 'trigger';
    shadow.appendChild(innerBtn);
    document.body.appendChild(host);

    const controller = new ToastController();
    const el = await mount(controller);
    controller.info('通知', { duration: 0 });
    await el.updateComplete;

    const card = el.renderRoot.querySelector<HTMLElement>('.toast-card')!;
    const closeBtn = el.renderRoot.querySelector<HTMLButtonElement>('.toast-close')!;

    // 閉じるボタンにフォーカスがある状態を準備した上で、実ブラウザの Shadow DOM retargeting
    // (focusout の composedPath()[0] は内側ボタン、続く focusin の relatedTarget は host) を再現
    closeBtn.focus();
    innerBtn.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: el })
    );
    card.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: host }));

    const focusSpy = vi.spyOn(innerBtn, 'focus');
    closeBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));

    expect(focusSpy).toHaveBeenCalledOnce();
  });
});
