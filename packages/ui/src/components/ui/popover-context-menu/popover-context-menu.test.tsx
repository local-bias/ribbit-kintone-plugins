// @vitest-environment happy-dom
import { mountShadowApp, type ShadowMount } from '@repo/shadow-dom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  PopoverContextMenuContent,
  PopoverContextMenuItem,
  PopoverContextMenuRoot,
  PopoverContextMenuSeparator,
  PopoverContextMenuSub,
  PopoverContextMenuSubContent,
  PopoverContextMenuSubTrigger,
  PopoverContextMenuTrigger,
} from './index';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // happy-dom は Popover API を実装していないため、呼び出しを記録するだけの代用品を置く
  const proto = HTMLElement.prototype as HTMLElement & { showPopover?: () => void };
  if (typeof proto.showPopover !== 'function') {
    proto.showPopover = function showPopover(this: HTMLElement) {
      this.setAttribute('data-test-popover-open', '');
    };
  }
});

afterEach(() => {
  document.body.innerHTML = '';
});

interface Handlers {
  onFirst?: (event: Event) => void;
  onSecond?: () => void;
  onSubItem?: () => void;
  onCardClick?: () => void;
}

const Menu = ({ onFirst, onSecond, onSubItem, onCardClick }: Handlers) => (
  <PopoverContextMenuRoot>
    <PopoverContextMenuTrigger asChild>
      <button type='button' data-testid='card' onClick={onCardClick}>
        card
      </button>
    </PopoverContextMenuTrigger>
    <PopoverContextMenuContent>
      <PopoverContextMenuItem onSelect={onFirst}>first</PopoverContextMenuItem>
      <PopoverContextMenuItem onSelect={onSecond}>second</PopoverContextMenuItem>
      <PopoverContextMenuItem disabled>disabled</PopoverContextMenuItem>
      <PopoverContextMenuSeparator />
      <PopoverContextMenuSub>
        <PopoverContextMenuSubTrigger>more</PopoverContextMenuSubTrigger>
        <PopoverContextMenuSubContent>
          <PopoverContextMenuItem onSelect={onSubItem}>sub-a</PopoverContextMenuItem>
          <PopoverContextMenuItem>sub-b</PopoverContextMenuItem>
        </PopoverContextMenuSubContent>
      </PopoverContextMenuSub>
    </PopoverContextMenuContent>
  </PopoverContextMenuRoot>
);

/** Shadow Root の中に描画する（kanban の desktop と同じ構成） */
const renderInShadowRoot = async (handlers: Handlers = {}): Promise<ShadowMount> => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const mount = mountShadowApp({ container, key: 'menu-test' });
  await act(async () => mount.render(<Menu {...handlers} />));
  return mount;
};

const query = (root: ParentNode, selector: string): HTMLElement => {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`${selector} が見つかりません`);
  }
  return element;
};

const openMenu = async (root: ParentNode) => {
  await act(async () => {
    query(root, '[data-testid="card"]').dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 20 })
    );
  });
};

const press = async (key: string) => {
  const target = activeElementOf(document) ?? document.body;
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true })
    );
  });
};

/** Shadow Root の中まで降りて、実際にフォーカスされている要素を返す */
const activeElementOf = (root: Document | ShadowRoot): HTMLElement | null => {
  const active = root.activeElement;
  if (active instanceof HTMLElement && active.shadowRoot) {
    return activeElementOf(active.shadowRoot) ?? active;
  }
  return active instanceof HTMLElement ? active : null;
};

const focusedText = (): string | undefined => activeElementOf(document)?.textContent ?? undefined;

/** マウスを要素の上に乗せる */
const hover = async (element: HTMLElement) => {
  await act(async () => {
    element.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
  });
};

/** 実際のクリックと同じく、pointerdown の後に click を送る */
const clickOn = async (element: HTMLElement) => {
  await act(async () => {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
    element.click();
  });
};

const menuItemByText = (root: ParentNode, text: string): HTMLElement => {
  const item = Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (element) => element.textContent === text
  );
  if (!item) {
    throw new Error(`項目 ${text} が見つかりません`);
  }
  return item;
};

const menus = (root: ParentNode): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>('[role="menu"]'));

describe('PopoverContextMenu（Shadow Root の中）', () => {
  it('右クリックで、最上位レイヤーに載せたメニューを開き、メニューにフォーカスする', async () => {
    const { shadowRoot } = await renderInShadowRoot();

    await openMenu(shadowRoot);

    const menu = query(shadowRoot, '[role="menu"]');
    const layer = menu.parentElement;
    expect(layer?.getAttribute('popover')).toBe('manual');
    expect(layer?.hasAttribute('data-test-popover-open')).toBe(true);
    expect(activeElementOf(document)).toBe(menu);
  });

  it('ArrowDown / ArrowUp / Home / End で、無効な項目を飛ばしながら1つずつ移動する', async () => {
    const { host, shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);

    await press('ArrowDown');
    // Radix はこの状態で最後の項目まで飛んでいた（document.activeElement がホスト要素のまま変わらないため）
    expect(document.activeElement).toBe(host);
    expect(focusedText()).toBe('first');
    await press('ArrowDown');
    expect(focusedText()).toBe('second');
    await press('ArrowDown');
    expect(focusedText()).toBe('more');
    await press('ArrowUp');
    expect(focusedText()).toBe('second');
    await press('Home');
    expect(focusedText()).toBe('first');
    await press('End');
    expect(focusedText()).toBe('more');
  });

  it('Enter で項目を選ぶと onSelect を呼んでメニューを閉じる', async () => {
    const onFirst = vi.fn();
    const { shadowRoot } = await renderInShadowRoot({ onFirst });
    await openMenu(shadowRoot);

    await press('ArrowDown');
    await press('Enter');

    expect(onFirst).toHaveBeenCalledTimes(1);
    expect(menus(shadowRoot)).toHaveLength(0);
  });

  it('onSelect で preventDefault すると、メニューを閉じない', async () => {
    const { shadowRoot } = await renderInShadowRoot({
      onFirst: (event) => event.preventDefault(),
    });
    await openMenu(shadowRoot);

    await act(async () => query(shadowRoot, '[role="menuitem"]').click());

    expect(menus(shadowRoot)).toHaveLength(1);
  });

  it('Escape で閉じる', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);

    await press('Escape');

    expect(menus(shadowRoot)).toHaveLength(0);
  });

  it('メニューの外をクリックすると閉じ、そのクリックは下の要素に届かない', async () => {
    const onCardClick = vi.fn();
    const { shadowRoot } = await renderInShadowRoot({ onCardClick });
    await openMenu(shadowRoot);
    const layer = query(shadowRoot, '[role="menu"]').parentElement as HTMLElement;

    await clickOn(layer);

    expect(menus(shadowRoot)).toHaveLength(0);
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it('長押しで開いた直後、指を離したときの click では閉じない', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);
    const layer = query(shadowRoot, '[role="menu"]').parentElement as HTMLElement;

    // 押し始めはトリガーの上（メニューが開く前）なので、レイヤーには click だけが届く
    await act(async () => layer.click());

    expect(menus(shadowRoot)).toHaveLength(1);
  });

  it('メニューの外でホイールを回すと閉じる', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);
    const layer = query(shadowRoot, '[role="menu"]').parentElement as HTMLElement;

    await act(async () => {
      layer.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
    });

    expect(menus(shadowRoot)).toHaveLength(0);
  });

  it('マウスで開いたサブメニューは、親の別の項目に乗ってもすぐには閉じず、少し待ってから閉じる', async () => {
    vi.useFakeTimers();
    try {
      const { shadowRoot } = await renderInShadowRoot();
      await openMenu(shadowRoot);
      await hover(query(shadowRoot, '[aria-haspopup="menu"]'));
      expect(menus(shadowRoot)).toHaveLength(2);

      // サブメニューへ斜めに移動する途中で、親の別の項目を横切る
      await hover(menuItemByText(shadowRoot, 'second'));
      expect(menus(shadowRoot)).toHaveLength(2);

      await act(async () => vi.advanceTimersByTime(200));
      expect(menus(shadowRoot)).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('サブメニューにたどり着けば、予約された「閉じる」は取り消される', async () => {
    vi.useFakeTimers();
    try {
      const { shadowRoot } = await renderInShadowRoot();
      await openMenu(shadowRoot);
      await hover(query(shadowRoot, '[aria-haspopup="menu"]'));
      await hover(menuItemByText(shadowRoot, 'second'));

      await act(async () => {
        menus(shadowRoot)[1]?.dispatchEvent(
          new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
        );
      });
      await act(async () => vi.advanceTimersByTime(200));

      expect(menus(shadowRoot)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('マウスで開いたサブメニューは、キーボードでそれを開く項目から離れると閉じる', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);
    await hover(query(shadowRoot, '[aria-haspopup="menu"]'));
    expect(menus(shadowRoot)).toHaveLength(2);

    await press('ArrowUp');

    expect(focusedText()).toBe('second');
    expect(menus(shadowRoot)).toHaveLength(1);
  });

  it('メニューの外を右クリックしても閉じる', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);
    const layer = query(shadowRoot, '[role="menu"]').parentElement as HTMLElement;

    await act(async () => {
      layer.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    });

    expect(menus(shadowRoot)).toHaveLength(0);
  });

  it('ArrowRight でサブメニューを開いて先頭の項目にフォーカスし、ArrowLeft で戻る', async () => {
    const { shadowRoot } = await renderInShadowRoot();
    await openMenu(shadowRoot);
    await press('End');

    await press('ArrowRight');
    expect(menus(shadowRoot)).toHaveLength(2);
    expect(focusedText()).toBe('sub-a');
    expect(query(shadowRoot, '[aria-haspopup="menu"]').getAttribute('aria-expanded')).toBe('true');

    await press('ArrowDown');
    expect(focusedText()).toBe('sub-b');

    await press('ArrowLeft');
    expect(menus(shadowRoot)).toHaveLength(1);
    expect(focusedText()).toBe('more');
  });

  it('サブメニューの項目を選ぶと、メニュー全体を閉じる', async () => {
    const onSubItem = vi.fn();
    const { shadowRoot } = await renderInShadowRoot({ onSubItem });
    await openMenu(shadowRoot);
    await press('End');
    await press('Enter');

    await press('Enter');

    expect(onSubItem).toHaveBeenCalledTimes(1);
    expect(menus(shadowRoot)).toHaveLength(0);
  });
});

describe('PopoverContextMenu（Shadow Root の外）', () => {
  it('Light DOM でも同じように開いて矢印キーで移動できる', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => root.render(<Menu />));

    await openMenu(container);
    await press('ArrowDown');
    await press('ArrowDown');

    expect(focusedText()).toBe('second');
    await act(async () => root.unmount());
  });
});
