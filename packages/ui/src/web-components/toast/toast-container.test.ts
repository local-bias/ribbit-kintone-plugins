import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastController } from './controller';
import { toast } from './toast';
import type { ToastContainer } from './toast-container';
import './toast-container';

let controller: ToastController;
let el: ToastContainer;
let root: ShadowRoot;

/** ライブ領域が読み上げを受け付けるまで待つ (挿入直後は文を入れない — toast-container.ts)。 */
const settleRegions = () => new Promise((r) => setTimeout(r, 150));

async function update(): Promise<ShadowRoot> {
  await el.updateComplete;
  return el.renderRoot as ShadowRoot;
}

beforeEach(async () => {
  controller = new ToastController();
  el = document.createElement('konomi-toast-v8') as ToastContainer;
  el.controller = controller;
  document.body.appendChild(el);
  await el.updateComplete;
  root = el.renderRoot as ShadowRoot;
});

afterEach(() => {
  el.remove();
  document.querySelectorAll('konomi-toast-v8').forEach((n) => {
    n.remove();
  });
});

describe('rendering', () => {
  it('renders nothing but the region when empty', async () => {
    expect(root.querySelector('.container')).not.toBeNull();
    expect(root.querySelectorAll('.toast-card')).toHaveLength(0);
  });

  it('renders one card per toast in order', async () => {
    controller.info('a');
    controller.info('b');
    await update();

    expect([...root.querySelectorAll('.toast-message')].map((n) => n.textContent)).toEqual([
      'a',
      'b',
    ]);
  });

  it('tags the card with its type', async () => {
    controller.success('a');
    await update();

    expect(root.querySelector('.toast-card')!.getAttribute('data-type')).toBe('success');
  });

  it('renders a description when present', async () => {
    controller.info('a', { description: '詳細' });
    await update();

    expect(root.querySelector('.toast-description')!.textContent).toBe('詳細');
    expect(root.querySelector('.toast-message')!.hasAttribute('data-titled')).toBe(true);
  });

  it('renders a spinner for loading toasts', async () => {
    controller.loading('アップロード中');
    await update();

    expect(root.querySelector('.toast-spinner')).not.toBeNull();
  });

  it('shows the timer ring only for auto-dismissing, non-loading toasts', async () => {
    controller.info('timed', { duration: 1000 });
    controller.info('persistent', { duration: 0 });
    controller.loading('loading');
    await update();

    const ringByType = [...root.querySelectorAll('.toast-card')].map((card) => [
      card.getAttribute('data-type'),
      card.querySelector('.toast-timer-ring') !== null,
    ]);

    expect(ringByType).toEqual([
      ['info', true],
      ['info', false],
      ['loading', false],
    ]);
  });

  it('reuses the card node when only the content changes', async () => {
    const id = controller.loading('アップロード中');
    await update();
    const before = root.querySelector('.toast-card');

    controller.update(id, { type: 'success', message: '完了' });
    await update();

    expect(root.querySelector('.toast-card')).toBe(before);
    expect(root.querySelector('.toast-message')!.textContent).toBe('完了');
  });
});

describe('interaction', () => {
  it('dismisses via the close button', async () => {
    controller.info('a');
    await update();

    root.querySelector<HTMLButtonElement>('.toast-close')!.click();

    expect(controller.state.items[0]?.dismissing).toBe(true);
  });

  it('runs the action and dismisses', async () => {
    const onClick = vi.fn();
    controller.info('削除しました', { action: { label: '元に戻す', onClick } });
    await update();

    root.querySelector<HTMLButtonElement>('.toast-action-btn')!.click();

    expect(onClick).toHaveBeenCalledOnce();
    expect(controller.state.items[0]?.dismissing).toBe(true);
  });

  it('pauses on hover and resumes on leave', async () => {
    controller.info('a', { duration: 1000 });
    await update();
    const card = root.querySelector('.toast-card')!;

    card.dispatchEvent(new MouseEvent('mouseenter'));
    expect(controller.state.items[0]?.paused).toBe(true);

    card.dispatchEvent(new MouseEvent('mouseleave'));
    expect(controller.state.items[0]?.paused).toBe(false);
  });
});

describe('accessibility', () => {
  it('labels the region', async () => {
    expect(root.querySelector('.container')!.getAttribute('role')).toBe('region');
    expect(root.querySelector('.container')!.getAttribute('aria-label')).toBe(
      controller.texts.regionLabel
    );
  });

  // ライブ領域は中身が変わる前から DOM にある必要がある。カードを role=status 付きで
  // 後から挿入する方式は、読み上げるかがスクリーンリーダーによってまちまちになる。
  it('keeps both live regions in the DOM even before any toast appears', () => {
    expect(root.querySelector('[role="status"]')).not.toBeNull();
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('announces errors assertively and everything else politely', async () => {
    await settleRegions();
    controller.error('失敗');
    controller.success('成功', { description: '保存しました' });
    await update();

    expect(root.querySelector('[role="alert"]')!.textContent).toBe('失敗');
    expect(root.querySelector('[role="status"]')!.textContent).toBe('成功 保存しました');
  });

  it('does not make the cards themselves live regions (no nested announcements)', async () => {
    controller.error('失敗');
    await update();

    const card = root.querySelector('.toast-card')!;
    expect(card.getAttribute('role')).toBeNull();
    expect(card.closest('[role="status"], [role="alert"]')).toBeNull();
  });

  it('announces again when update() changes the content (loading → success)', async () => {
    await settleRegions();
    const id = controller.loading('保存中');
    await update();
    expect(root.querySelector('[role="status"]')!.textContent).toBe('保存中');

    controller.update(id, { type: 'success', message: '保存しました' });
    await update();
    expect(root.querySelector('[role="status"]')!.textContent).toBe('保存しました');
  });

  it('re-announces an identical message by changing the region text', async () => {
    await settleRegions();
    controller.info('同じ');
    await update();
    const first = root.querySelector('[role="status"]')!.textContent;

    controller.info('同じ');
    await update();
    const second = root.querySelector('[role="status"]')!.textContent;

    expect(second).not.toBe(first);
    expect(second!.trim()).toBe('同じ');
  });

  it('labels the close button', async () => {
    controller.configure({ texts: { closeLabel: 'Close' } });
    controller.info('a');
    await update();

    expect(root.querySelector('.toast-close')!.getAttribute('aria-label')).toBe('Close');
  });

  it('reflects the configured position', async () => {
    controller.configure({ position: 'top-left' });
    await update();

    expect(root.querySelector('.container')!.getAttribute('data-position')).toBe('top-left');
  });
});

describe('focus after dismissing a focused toast', () => {
  const closeButtons = () => [...root.querySelectorAll<HTMLButtonElement>('.toast-close')];
  let opener: HTMLButtonElement;

  beforeEach(() => {
    opener = document.createElement('button');
    document.body.appendChild(opener);
  });
  afterEach(() => opener.remove());

  it('moves focus to the next toast in the same column', async () => {
    controller.info('a', { duration: 0 });
    controller.info('b', { duration: 0 });
    await update();

    closeButtons()[0]?.focus();
    closeButtons()[0]?.click();
    await update();

    expect(root.activeElement).toBe(closeButtons()[1]);
  });

  it('falls back to the previous toast when the last one is dismissed', async () => {
    controller.info('a', { duration: 0 });
    controller.info('b', { duration: 0 });
    await update();

    closeButtons()[1]?.focus();
    closeButtons()[1]?.click();

    expect(root.activeElement).toBe(closeButtons()[0]);
  });

  it('returns focus to where it was before entering the toasts when none remain', async () => {
    controller.info('a', { duration: 0 });
    await update();

    opener.focus();
    const close = closeButtons()[0];
    close?.focus();
    close?.click();

    expect(document.activeElement).toBe(opener);
  });

  it('does not move focus on a mouse click (Chrome focuses buttons on click)', async () => {
    controller.info('a', { duration: 1000 });
    controller.info('b', { duration: 1000 });
    await update();

    closeButtons()[0]?.focus();
    closeButtons()[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await update();

    // 隣へ移すと、隣がフォーカス中として一時停止したまま消えなくなる
    expect(root.activeElement).not.toBe(closeButtons()[1]);
    expect(controller.state.items.find((i) => i.message === 'b')!.paused).toBe(false);
  });

  it('leaves focus alone when the dismissed toast did not have it', async () => {
    controller.info('a', { duration: 0 });
    controller.info('b', { duration: 0 });
    await update();

    opener.focus();
    closeButtons()[0]?.click();

    expect(document.activeElement).toBe(opener);
  });

  it('does not pull focus back when the action moved it elsewhere', async () => {
    controller.info('削除しました', {
      duration: 0,
      action: { label: '元に戻す', onClick: () => opener.focus() },
    });
    controller.info('b', { duration: 0 });
    await update();

    root.querySelector<HTMLButtonElement>('.toast-action-btn')!.focus();
    root.querySelector<HTMLButtonElement>('.toast-action-btn')!.click();

    expect(document.activeElement).toBe(opener);
  });
});

describe('announcement of actions', () => {
  it('appends that an action is available, without reading the button label', async () => {
    await settleRegions();
    controller.info('削除しました', { action: { label: '元に戻す', onClick: () => {} } });
    await update();

    const spoken = root.querySelector('[role="status"]')!.textContent!;
    expect(spoken).toBe('削除しました 操作ボタンがあります');
    expect(spoken).not.toContain('元に戻す');
  });

  it('uses the configured wording', async () => {
    await settleRegions();
    controller.configure({ texts: { actionsAvailable: 'Actions available' } });
    controller.info('Deleted', { action: { label: 'Undo', onClick: () => {} } });
    await update();

    expect(root.querySelector('[role="status"]')!.textContent).toBe('Deleted Actions available');
  });

  it('hides the decorative icons from assistive technology', async () => {
    controller.success('a');
    await update();

    expect(root.querySelector('.toast-icon')!.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.toast-close svg')!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('toast singleton', () => {
  afterEach(() => {
    toast.dismissAll();
    document.querySelectorAll('konomi-toast-v8').forEach((n) => {
      n.remove();
    });
  });

  it('lazily mounts a single container', () => {
    const before = document.querySelectorAll('konomi-toast-v8').length;

    toast.success('a');
    toast.error('b');

    expect(document.querySelectorAll('konomi-toast-v8').length).toBe(before + 1);
  });

  it('forwards every show helper to the controller', () => {
    // maxVisible / 直前テストの残骸に左右されないよう、返された id で引く
    toast.configure({ maxVisible: 100 });
    const created = [
      toast.success('s'),
      toast.error('e'),
      toast.warning('w'),
      toast.info('i'),
      toast.loading('l'),
      toast.show({ message: 'x', type: 'info' }),
    ];

    const byId = new Map(toast.controller.state.items.map((t) => [t.id, t]));
    expect(created.map((id) => byId.get(id)?.type)).toEqual([
      'success',
      'error',
      'warning',
      'info',
      'loading',
      'info',
    ]);
  });

  it('forwards dismiss, update and configure', () => {
    toast.configure({ maxVisible: 10 });
    const id = toast.loading('a');

    toast.update(id, { message: 'b', duration: 0 });
    expect(toast.controller.state.items.find((t) => t.id === id)!.message).toBe('b');

    toast.dismiss(id);
    expect(toast.controller.state.items.find((t) => t.id === id)!.dismissing).toBe(true);
  });
});
