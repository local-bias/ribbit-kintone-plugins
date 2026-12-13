import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ContextMenu } from './context-menu';
import { getNextMenuIndex } from './navigation';
import { placeAtPoint, placeBeside, VIEWPORT_MARGIN } from './position';

describe('ContextMenu position / navigation', () => {
  it('画面端をはみ出す場合は反対側に反転し画面内にクランプする', () => {
    expect(
      placeAtPoint({ x: 950, y: 780 }, { width: 200, height: 150 }, { width: 1000, height: 800 })
    ).toEqual({ x: 750, y: 630 });

    expect(
      placeBeside(
        { top: 100, right: 900, bottom: 130, left: 720 },
        { width: 200, height: 120 },
        { width: 1000, height: 800 },
        { sideOffset: 4, alignOffset: 0 }
      )
    ).toEqual({ x: 516, y: 100 });

    expect(
      placeAtPoint({ x: 0, y: 0 }, { width: 200, height: 100 }, { width: 1000, height: 800 })
    ).toEqual({ x: VIEWPORT_MARGIN, y: VIEWPORT_MARGIN });
  });

  it('矢印キーと Home / End の移動先を計算する', () => {
    expect(getNextMenuIndex(-1, 3, 'ArrowDown')).toBe(0);
    expect(getNextMenuIndex(2, 3, 'ArrowDown')).toBe(2);
    expect(getNextMenuIndex(-1, 3, 'ArrowUp')).toBe(2);
    expect(getNextMenuIndex(0, 3, 'ArrowUp')).toBe(0);
    expect(getNextMenuIndex(1, 3, 'Home')).toBe(0);
    expect(getNextMenuIndex(1, 3, 'End')).toBe(2);
    expect(getNextMenuIndex(0, 0, 'ArrowDown')).toBeNull();
  });
});

describe('ContextMenu (Shadow Root)', () => {
  it('右クリックで開き、項目選択・サブメニュー・Escape キーが動作する', () => {
    const onOpen = vi.fn();
    const onChangeStatus = vi.fn();
    const onDelete = vi.fn();

    const view = renderInShadow(
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          <div data-testid='target'>カード</div>
        </ContextMenu.Trigger>
        <ContextMenu.Content aria-label='カードメニュー'>
          <ContextMenu.Item onSelect={onOpen}>開く</ContextMenu.Item>
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger>ステータス変更</ContextMenu.SubTrigger>
            <ContextMenu.SubContent>
              <ContextMenu.Item onSelect={() => onChangeStatus('進行中')}>進行中</ContextMenu.Item>
            </ContextMenu.SubContent>
          </ContextMenu.Sub>
          <ContextMenu.Separator />
          <ContextMenu.Item tone='destructive' onSelect={onDelete}>
            削除
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
    );

    const target = view.shadowRoot.querySelector('[data-testid="target"]') as HTMLElement | null;
    expect(view.shadowRoot.querySelector('[role="menu"]')).toBeNull();

    // 右クリックでメニューを開く
    act(() => {
      target?.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 120,
        })
      );
    });
    expect(view.shadowRoot.querySelector('[role="menu"]')).not.toBeNull();

    // 項目クリックでコールバックが呼ばれメニューが閉じる
    const openItem = Array.from(view.shadowRoot.querySelectorAll('[role="menuitem"]')).find(
      (el) => el.textContent === '開く'
    ) as HTMLElement | undefined;
    act(() => {
      openItem?.click();
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(view.shadowRoot.querySelector('[role="menu"]')).toBeNull();

    // 再度開いてサブメニューを操作する
    act(() => {
      target?.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 120,
        })
      );
    });
    const subTrigger = Array.from(view.shadowRoot.querySelectorAll('[role="menuitem"]')).find(
      (el) => el.textContent === 'ステータス変更'
    ) as HTMLElement | undefined;
    act(() => {
      subTrigger?.click();
    });
    const subItem = Array.from(view.shadowRoot.querySelectorAll('[role="menuitem"]')).find(
      (el) => el.textContent === '進行中'
    ) as HTMLElement | undefined;
    expect(subItem).not.toBeNull();
    act(() => {
      subItem?.click();
    });
    expect(onChangeStatus).toHaveBeenCalledWith('進行中');
    expect(view.shadowRoot.querySelector('[role="menu"]')).toBeNull();

    // Escape キーで閉じる
    act(() => {
      target?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 80 })
      );
    });
    const menu = view.shadowRoot.querySelector('[role="menu"]') as HTMLElement | null;
    act(() => {
      menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(view.shadowRoot.querySelector('[role="menu"]')).toBeNull();

    view.unmount();
  });
});
