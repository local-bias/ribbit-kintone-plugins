import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../dialog';
import { Popover, PopoverMenu, PopoverMenuItem } from '../popover';
import { Drawer } from './drawer';

afterEach(() => {
  document.documentElement.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('scrollbar-gutter');
});

describe('Drawer (Shadow Root)', () => {
  it('modal=true で <dialog> を開き、幅クラス・サイド属性・ARIA・閉じるボタンが動作する', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onClose} side='right' size='wide'>
        <Drawer.Header>
          <Drawer.Title>カスタマイズ管理</Drawer.Title>
          <Drawer.Description>JS・CSS を管理します</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body>コンテンツ</Drawer.Body>
        <Drawer.Footer align='between'>
          <span>フッター</span>
        </Drawer.Footer>
      </Drawer.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog');
    const title = view.shadowRoot.querySelector('h2');
    const desc = view.shadowRoot.querySelector('p');
    expect(dialog).not.toBeNull();
    expect(dialog?.dataset.side).toBe('right');
    expect(dialog?.className).toContain('w-(--rb-drawer-w-wide)');
    expect(dialog?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(dialog?.getAttribute('aria-describedby')).toBe(desc?.id);

    const closeBtn = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-label="閉じる"]'
    );
    act(() => {
      closeBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('modal=false は背景ページをロックせず非モーダルな aside[role=dialog] として描画し、Esc で閉じる', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onClose} modal={false} size='wide'>
        <Drawer.Header>
          <Drawer.Title>カスタマイズ</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body padding='none'>
          <button type='button'>内部操作</button>
        </Drawer.Body>
      </Drawer.Root>
    );

    const panel = view.shadowRoot.querySelector<HTMLElement>('aside[role="dialog"]');
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('aria-modal')).toBe('false');
    expect(document.documentElement.style.overflow).toBe('');

    act(() => {
      panel?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('modal=false かつ dismissible=false のとき Esc や閉じるボタンでは閉じない', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onClose} modal={false} dismissible={false}>
        <Drawer.Header>
          <Drawer.Title>ドラッグ中</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>本文</Drawer.Body>
      </Drawer.Root>
    );

    const panel = view.shadowRoot.querySelector<HTMLElement>('aside[role="dialog"]');
    const closeBtn = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-label="閉じる"]'
    );
    expect(closeBtn?.disabled).toBe(true);

    act(() => {
      panel?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    view.unmount();
  });

  it('closeOnBackdropClick=false のときモーダル背景クリックでは閉じない', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onClose} modal closeOnBackdropClick={false}>
        <Drawer.Body>本文</Drawer.Body>
      </Drawer.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog');
    act(() => {
      dialog?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      dialog?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    view.unmount();
  });

  it('非モーダル Drawer 内の ConfirmDialog 上で Escape を押しても親 Drawer は閉じない', () => {
    const onDrawerClose = vi.fn();
    const onDialogClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onDrawerClose} modal={false}>
        <Drawer.Header>
          <Drawer.Title>ドロワー</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>
          <ConfirmDialog
            open
            title='確認'
            confirmLabel='実行'
            cancelLabel='キャンセル'
            onClose={onDialogClose}
            onConfirm={() => {}}
          />
        </Drawer.Body>
      </Drawer.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog');
    expect(dialog).not.toBeNull();
    const cancelBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent === 'キャンセル'
    );

    act(() => {
      cancelBtn?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
      dialog?.dispatchEvent(new Event('cancel', { cancelable: true }));
    });

    expect(onDialogClose).toHaveBeenCalledTimes(1);
    expect(onDrawerClose).not.toHaveBeenCalled();

    view.unmount();
  });

  it('非モーダル Drawer 内の PopoverMenu 展開中に Escape を押すとメニューのみ閉じ、親 Drawer は閉じない', () => {
    const onDrawerClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onDrawerClose} modal={false}>
        <Drawer.Header
          actions={
            <PopoverMenu triggerLabel='操作'>
              <PopoverMenuItem onSelect={() => {}}>項目A</PopoverMenuItem>
            </PopoverMenu>
          }
        >
          <Drawer.Title>ドロワー</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>本文</Drawer.Body>
      </Drawer.Root>
    );

    const trigger = Array.from(view.shadowRoot.querySelectorAll('button')).find(
      (b) => b.textContent === '操作'
    );
    const menu = view.shadowRoot.querySelector<HTMLElement>('[role="menu"]');
    expect(trigger).not.toBeNull();
    expect(menu).not.toBeNull();

    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      menu?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(onDrawerClose).not.toHaveBeenCalled();

    view.unmount();
  });

  it('非モーダル Drawer 内の Popover 展開中に Escape を押すと Popover のみ閉じ、親 Drawer は閉じない', () => {
    const onDrawerClose = vi.fn();
    const view = renderInShadow(
      <Drawer.Root open onClose={onDrawerClose} modal={false}>
        <Drawer.Header>
          <Drawer.Title>ドロワー</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>
          <Popover triggerIcon={<span>i</span>} triggerAriaLabel='情報' panelAriaLabel='情報'>
            <div>詳細</div>
          </Popover>
        </Drawer.Body>
      </Drawer.Root>
    );

    const trigger = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]'
    );
    const panel = view.shadowRoot.querySelector<HTMLElement>('[role="dialog"][aria-label="情報"]');
    expect(trigger).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(panel?.hidden).toBe(true);

    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(panel?.hidden).toBe(false);

    act(() => {
      panel?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(panel?.hidden).toBe(true);
    expect(onDrawerClose).not.toHaveBeenCalled();

    view.unmount();
  });

  it('trapFocus は tabIndex=-1 の要素を循環対象から除外する', () => {
    const view = renderInShadow(
      <Drawer.Root open onClose={() => {}} modal={false} trapFocus>
        <Drawer.Header showCloseButton={false}>
          <Drawer.Title>ドロワー</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>
          <button type='button' data-testid='first'>
            先頭
          </button>
          <button type='button' data-testid='last'>
            末尾
          </button>
          <button type='button' tabIndex={-1} data-testid='roving'>
            非選択タブ
          </button>
        </Drawer.Body>
      </Drawer.Root>
    );

    const panel = view.shadowRoot.querySelector<HTMLElement>('aside[role="dialog"]');
    const first = view.shadowRoot.querySelector<HTMLButtonElement>('[data-testid="first"]');
    const last = view.shadowRoot.querySelector<HTMLButtonElement>('[data-testid="last"]');
    const roving = view.shadowRoot.querySelector<HTMLButtonElement>('[data-testid="roving"]');
    expect(first).not.toBeNull();
    expect(last).not.toBeNull();
    expect(roving).not.toBeNull();

    // happy-dom では offsetParent が既定で null のため可視要素を模倣する
    for (const el of [first, last, roving]) {
      if (el) {
        Object.defineProperty(el, 'offsetParent', { configurable: true, value: panel });
      }
    }

    last?.focus();
    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    act(() => {
      last?.dispatchEvent(tabEvent);
    });
    expect(tabEvent.defaultPrevented).toBe(true);
    expect(view.shadowRoot.activeElement).toBe(first);

    view.unmount();
  });
});
