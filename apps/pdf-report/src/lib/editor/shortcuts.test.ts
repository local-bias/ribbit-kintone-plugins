// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  consumesArrowKeys,
  consumesDeleteKey,
  getEventOriginTarget,
  hasOpenPopoverInRoot,
  isTextEditableElement,
  type ResolveDesignerShortcutContext,
  resolveDesignerShortcut,
} from './shortcuts';

const DEFAULT_CTX: ResolveDesignerShortcutContext = {
  isDragging: false,
  selectedCount: 1,
  readOnly: false,
  saving: false,
  hasOpenPopover: false,
};

const createKeyEvent = (
  target: EventTarget,
  init: KeyboardEventInit & { keyCode?: number; composedPath?: EventTarget[] }
): KeyboardEvent => {
  const { composedPath, keyCode, ...keyboardInit } = init;
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keyboardInit });
  Object.defineProperty(event, 'target', { value: target, configurable: true });
  if (composedPath) {
    Object.defineProperty(event, 'composedPath', {
      value: () => composedPath,
      configurable: true,
    });
  }
  if (keyCode !== undefined) {
    Object.defineProperty(event, 'keyCode', { value: keyCode, configurable: true });
  }
  return event;
};

describe('designer shortcuts', () => {
  it('document.body にフォーカスがある場合でも Undo/Redo/Duplicate/Delete/Arrow/Escape を解決する', () => {
    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'z', ctrlKey: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'undo' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'Z', ctrlKey: true, shiftKey: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'redo' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'y', ctrlKey: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'redo' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'd', metaKey: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'duplicate' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'Delete' }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'delete' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'ArrowRight', shiftKey: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'nudge', dx: 5, dy: 0 }, preventDefault: true });

    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'ArrowUp' }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'nudge', dx: 0, dy: -0.5 }, preventDefault: true });

    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'Escape' }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'escape' }, preventDefault: true });
  });

  it('通常ボタンにフォーカスがある場合でも Delete / Arrow / Ctrl+Z / Ctrl+D を有効にする', () => {
    const button = document.createElement('button');
    document.body.appendChild(button);

    expect(isTextEditableElement(button)).toBe(false);
    expect(consumesArrowKeys(button)).toBe(false);
    expect(consumesDeleteKey(button)).toBe(false);

    expect(resolveDesignerShortcut(createKeyEvent(button, { key: 'Delete' }), DEFAULT_CTX)).toEqual(
      { action: { type: 'delete' }, preventDefault: true }
    );

    expect(
      resolveDesignerShortcut(createKeyEvent(button, { key: 'ArrowLeft' }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'nudge', dx: -0.5, dy: 0 }, preventDefault: true });

    expect(
      resolveDesignerShortcut(createKeyEvent(button, { key: 'z', ctrlKey: true }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'undo' }, preventDefault: true });

    button.remove();
  });

  it('テキスト入力欄や Combobox ではショートカットを抑止する', () => {
    const input = document.createElement('input');
    input.type = 'text';
    const textarea = document.createElement('textarea');
    const combobox = document.createElement('input');
    combobox.setAttribute('role', 'combobox');

    for (const el of [input, textarea, combobox]) {
      expect(isTextEditableElement(el)).toBe(true);
      expect(
        resolveDesignerShortcut(createKeyEvent(el, { key: 'z', ctrlKey: true }), DEFAULT_CTX)
      ).toEqual({ action: null, preventDefault: false });
      expect(resolveDesignerShortcut(createKeyEvent(el, { key: 'Delete' }), DEFAULT_CTX)).toEqual({
        action: null,
        preventDefault: false,
      });
      expect(
        resolveDesignerShortcut(createKeyEvent(el, { key: 'ArrowRight' }), DEFAULT_CTX)
      ).toEqual({ action: null, preventDefault: false });
    }
  });

  it('checkbox / color / radio / select は Ctrl+Z を通しつつ矢印キー消費コントロールは矢印を抑止する', () => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const color = document.createElement('input');
    color.type = 'color';
    const radio = document.createElement('input');
    radio.type = 'radio';
    const select = document.createElement('select');

    for (const el of [checkbox, color, radio, select]) {
      expect(isTextEditableElement(el)).toBe(false);
      expect(
        resolveDesignerShortcut(createKeyEvent(el, { key: 'z', ctrlKey: true }), DEFAULT_CTX)
      ).toEqual({ action: { type: 'undo' }, preventDefault: true });
    }

    // radio と select は自身の矢印操作を阻害しない
    expect(
      resolveDesignerShortcut(createKeyEvent(radio, { key: 'ArrowRight' }), DEFAULT_CTX)
    ).toEqual({ action: null, preventDefault: false });
    expect(
      resolveDesignerShortcut(createKeyEvent(select, { key: 'ArrowDown' }), DEFAULT_CTX)
    ).toEqual({ action: null, preventDefault: false });

    // checkbox / color 変更直後は矢印キー移動も動作する
    expect(
      resolveDesignerShortcut(createKeyEvent(checkbox, { key: 'ArrowDown' }), DEFAULT_CTX)
    ).toEqual({ action: { type: 'nudge', dx: 0, dy: 0.5 }, preventDefault: true });
  });

  it('Shadow DOM 越しのイベントでは composedPath()[0] の発生元要素を判定する', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const innerInput = document.createElement('input');
    innerInput.type = 'text';
    shadow.appendChild(innerInput);
    document.body.appendChild(host);

    const event = createKeyEvent(host, {
      key: 'z',
      ctrlKey: true,
      composedPath: [innerInput, shadow, host, document.body, document, window],
    });
    expect(getEventOriginTarget(event)).toBe(innerInput);
    expect(resolveDesignerShortcut(event, DEFAULT_CTX)).toEqual({
      action: null,
      preventDefault: false,
    });

    host.remove();
  });

  it('IME 変換中（isComposing / keyCode 229）は発火しない', () => {
    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'Delete', isComposing: true }),
        DEFAULT_CTX
      )
    ).toEqual({ action: null, preventDefault: false });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, { key: 'Escape', keyCode: 229 }),
        DEFAULT_CTX
      )
    ).toEqual({ action: null, preventDefault: false });
  });

  it('IME オン等で event.key が非 ASCII（Process / keyCode 229 含む）の場合でも非変換中の Ctrl/Cmd + event.code で Undo/Redo/Duplicate が動く', () => {
    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, {
          key: 'Process',
          code: 'KeyZ',
          ctrlKey: true,
          keyCode: 229,
        }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'undo' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, {
          key: 'Process',
          code: 'KeyZ',
          ctrlKey: true,
          shiftKey: true,
          keyCode: 229,
        }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'redo' }, preventDefault: true });

    expect(
      resolveDesignerShortcut(
        createKeyEvent(document.body, {
          key: 'Process',
          code: 'KeyD',
          ctrlKey: true,
          keyCode: 229,
        }),
        DEFAULT_CTX
      )
    ).toEqual({ action: { type: 'duplicate' }, preventDefault: true });
  });

  it('未選択時・読み取り専用時・ポップオーバー展開中のガードが機能する', () => {
    // 未選択時の Ctrl+D は複製しないがブラウザのブックマーク追加を抑止する
    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'd', ctrlKey: true }), {
        ...DEFAULT_CTX,
        selectedCount: 0,
      })
    ).toEqual({ action: null, preventDefault: true });

    // 読み取り専用時は Delete / Arrow / Duplicate を抑止
    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'Delete' }), {
        ...DEFAULT_CTX,
        readOnly: true,
      })
    ).toEqual({ action: null, preventDefault: false });

    // ポップオーバー展開中は Escape / Arrow / Delete を奪わない
    expect(
      resolveDesignerShortcut(createKeyEvent(document.body, { key: 'Escape' }), {
        ...DEFAULT_CTX,
        hasOpenPopover: true,
      })
    ).toEqual({ action: null, preventDefault: false });

    // 保存中はすべての編集ショートカットを抑止する
    for (const keyInit of [
      { key: 'z', ctrlKey: true },
      { key: 'd', ctrlKey: true },
      { key: 'Delete' },
      { key: 'ArrowRight' },
      { key: 'Escape' },
    ]) {
      expect(
        resolveDesignerShortcut(createKeyEvent(document.body, keyInit), {
          ...DEFAULT_CTX,
          saving: true,
        })
      ).toEqual({ action: null, preventDefault: false });
    }
  });

  it('hasOpenPopoverInRoot は常駐 ToastViewport / Tooltip や閉じた popover を誤検知せず、対話ポップオーバーのみ検知する', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });

    const toastViewport = document.createElement('div');
    toastViewport.setAttribute('popover', 'manual');
    toastViewport.setAttribute('aria-live', 'polite');
    toastViewport.className = 'rb-toast-viewport';
    shadow.appendChild(toastViewport);

    const tooltip = document.createElement('div');
    tooltip.setAttribute('popover', 'manual');
    tooltip.setAttribute('role', 'tooltip');
    shadow.appendChild(tooltip);

    const closedMenu = document.createElement('div');
    closedMenu.setAttribute('popover', 'manual');
    closedMenu.setAttribute('role', 'menu');
    shadow.appendChild(closedMenu);

    // :popover-open 非対応環境フォールバックでも誤検知しない
    expect(hasOpenPopoverInRoot(shadow)).toBe(false);

    // :popover-open 対応ブラウザを模擬: ToastViewport / Tooltip に data-open が付いていても除外される
    const originalQuerySelector = shadow.querySelector.bind(shadow);
    const mockOpenSet = new Set<Element>([toastViewport, tooltip]);
    shadow.querySelector = ((selector: string) => {
      if (selector.startsWith(':popover-open')) {
        const notMatch = Array.from(selector.matchAll(/:not\(([^)]+)\)/g)).map((m) => m[1] ?? '');
        for (const el of mockOpenSet) {
          if (notMatch.every((sub) => !el.matches(sub))) {
            return el;
          }
        }
        return null;
      }
      return originalQuerySelector(selector);
    }) as typeof shadow.querySelector;

    expect(hasOpenPopoverInRoot(shadow)).toBe(false);

    // 対話ポップオーバー（menu）が開いたら true
    mockOpenSet.add(closedMenu);
    expect(hasOpenPopoverInRoot(shadow)).toBe(true);
    mockOpenSet.delete(closedMenu);
    expect(hasOpenPopoverInRoot(shadow)).toBe(false);

    // Combobox の listbox が開いたら true
    const listbox = document.createElement('div');
    listbox.setAttribute('role', 'listbox');
    shadow.appendChild(listbox);
    expect(hasOpenPopoverInRoot(shadow)).toBe(true);
  });

  it('ShadowRoot 境界で stopPropagation される環境でも ShadowRoot + window 監視で重複なく1回だけ解決される', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const dialog = document.createElement('dialog');
    const button = document.createElement('button');
    dialog.appendChild(button);
    shadow.appendChild(dialog);
    document.body.appendChild(host);

    // DialogRoot と同じく ShadowRoot 境界で kintone 側への伝播を止める先行リスナーを再現
    shadow.addEventListener('keydown', (event) => {
      if (event.target instanceof Node && dialog.contains(event.target)) {
        event.stopPropagation();
      }
    });

    const handledEvents = new WeakSet<Event>();
    const actions: string[] = [];
    const listener: EventListener = (rawEvent) => {
      if (!(rawEvent instanceof KeyboardEvent)) return;
      if (handledEvents.has(rawEvent)) return;
      handledEvents.add(rawEvent);
      const { action } = resolveDesignerShortcut(rawEvent, DEFAULT_CTX);
      if (action) actions.push(action.type);
    };

    shadow.addEventListener('keydown', listener);
    window.addEventListener('keydown', listener);

    try {
      // ShadowRoot 内ボタンからの keydown（stopPropagation されても ShadowRoot リスナーで 1 回処理）
      button.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, composed: true })
      );
      expect(actions).toEqual(['delete']);

      // ShadowRoot 外（document.body）からの keydown（window リスナーで 1 回処理）
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, composed: true })
      );
      expect(actions).toEqual(['delete', 'undo']);
    } finally {
      shadow.removeEventListener('keydown', listener);
      window.removeEventListener('keydown', listener);
      host.remove();
    }
  });
});
