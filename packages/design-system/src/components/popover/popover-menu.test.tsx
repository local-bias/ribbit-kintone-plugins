import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PopoverMenu, PopoverMenuItem, PopoverMenuSeparator } from './popover';

describe('PopoverMenu / PopoverMenuItem / PopoverMenuSeparator', () => {
  const originalShow = HTMLElement.prototype.showPopover;
  const originalHide = HTMLElement.prototype.hidePopover;

  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      value: originalShow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      value: originalHide,
      configurable: true,
      writable: true,
    });
  });

  it('フォールバック経路で開閉・Escape クローズ・アイテム選択・href/disabled/separator を検証する', () => {
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const onSelect = vi.fn();
    const view = renderInShadow(
      <PopoverMenu triggerIcon={<span>⋮</span>} triggerTooltip='操作'>
        <PopoverMenuItem onSelect={onSelect}>実行</PopoverMenuItem>
        <PopoverMenuItem selected onSelect={onSelect}>
          選択済み
        </PopoverMenuItem>
        <PopoverMenuItem href='https://example.com' disabled onSelect={onSelect}>
          無効リンク
        </PopoverMenuItem>
        <PopoverMenuSeparator />
      </PopoverMenu>
    );

    const trigger = view.shadowRoot.querySelector(
      'button[aria-haspopup="menu"]'
    ) as HTMLButtonElement;
    const menu = view.shadowRoot.querySelector('[role="menu"]') as HTMLDivElement;
    expect(trigger.getAttribute('aria-label')).toBe('メニューを開く');
    expect(menu.hidden).toBe(true);

    act(() => {
      trigger.click();
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(menu.hidden).toBe(false);

    const radioItem = view.shadowRoot.querySelector('[role="menuitemradio"]');
    expect(radioItem?.getAttribute('aria-checked')).toBe('true');

    const disabledLink = view.shadowRoot.querySelector('a[role="menuitem"]');
    expect(disabledLink?.hasAttribute('href')).toBe(false);
    expect(disabledLink?.getAttribute('aria-disabled')).toBe('true');
    expect(view.shadowRoot.querySelector('hr')).not.toBeNull();

    const firstItem = view.shadowRoot.querySelector('[role="menuitem"]') as HTMLButtonElement;
    act(() => {
      firstItem.click();
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      trigger.click();
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    view.unmount();
  });

  it('ネイティブ Popover API 経路で popover="auto" / toggle / hidePopover を処理する', () => {
    const showPopover = vi.fn();
    const hidePopover = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      value: showPopover,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      value: hidePopover,
      configurable: true,
      writable: true,
    });

    const view = renderInShadow(
      <PopoverMenu triggerLabel='メニュー'>
        <PopoverMenuItem onSelect={() => {}}>項目</PopoverMenuItem>
      </PopoverMenu>
    );
    const trigger = view.shadowRoot.querySelector(
      'button[aria-haspopup="menu"]'
    ) as HTMLButtonElement;
    const menu = view.shadowRoot.querySelector('[role="menu"]') as HTMLDivElement;
    expect(menu.getAttribute('popover')).toBe('auto');
    expect(trigger.getAttribute('popovertarget')).toBe(menu.id);

    act(() => {
      const evt = new Event('toggle') as Event & { newState: string };
      evt.newState = 'open';
      menu.dispatchEvent(evt);
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(hidePopover).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
