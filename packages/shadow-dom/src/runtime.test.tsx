import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  getDeepActiveElement,
  isEventInside,
  mountShadowRoot,
  renderShadowConfig,
  renderShadowDesktop,
  SURFACE_ATTRIBUTE,
  THEME_ATTRIBUTE,
} from './runtime';
import { renderInShadow } from './testing';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

describe('runtime (Emotion 非依存 Shadow Root 基盤)', () => {
  it('data-surface と data-theme をホスト要素へ付与し動的に切り替えられる', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const mount = mountShadowRoot({
      container,
      key: 'plugin-a',
      surface: 'config',
      theme: 'light',
    });

    expect(mount.host.getAttribute(SURFACE_ATTRIBUTE)).toBe('config');
    expect(mount.host.getAttribute(THEME_ATTRIBUTE)).toBe('light');

    mount.setTheme('dark');
    mount.setSurface('desktop');
    expect(mount.host.getAttribute(THEME_ATTRIBUTE)).toBe('dark');
    expect(mount.host.getAttribute(SURFACE_ATTRIBUTE)).toBe('desktop');

    mount.unmount();
  });

  it('renderShadowConfig は #settings のプレースホルダを除去して config サーフェスで描画する', () => {
    const root = document.createElement('div');
    root.id = 'settings';
    root.innerHTML = '<p>読み込み中...</p>';
    document.body.appendChild(root);

    let mount: ReturnType<typeof renderShadowConfig> | undefined;
    act(() => {
      mount = renderShadowConfig(<div data-testid='hello'>設定画面</div>, {
        key: 'cfg-test',
        css: '.hello { color: blue; }',
      });
    });

    expect(root.querySelector('p')).toBeNull();
    expect(mount?.host.getAttribute(SURFACE_ATTRIBUTE)).toBe('config');
    expect(mount?.shadowRoot.querySelector('[data-testid="hello"]')?.textContent).toBe('設定画面');
    // base.css + font css + passed css = 3 sheets
    expect(mount?.shadowRoot.adoptedStyleSheets.length).toBe(3);

    act(() => {
      mount?.unmount();
    });
  });

  it('renderShadowDesktop は既定で editable キーボード隔離を有効にする', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const outerListener = vi.fn();
    container.addEventListener('keydown', outerListener);

    let mount: ReturnType<typeof renderShadowDesktop> | undefined;
    act(() => {
      mount = renderShadowDesktop(
        <div>
          <input type='text' />
          <button type='button'>クリック</button>
        </div>,
        { container, key: 'desk-test' }
      );
    });

    const input = mount?.shadowRoot.querySelector('input');
    const button = mount?.shadowRoot.querySelector('button');
    expect(input).not.toBeNull();
    expect(button).not.toBeNull();

    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true, composed: true }));
    expect(outerListener).not.toHaveBeenCalled();

    button?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true })
    );
    expect(outerListener).toHaveBeenCalledTimes(1);

    act(() => {
      mount?.unmount();
    });
  });

  it('getDeepActiveElement と isEventInside が Shadow Root 境界を跨いで正しく動作する', () => {
    const result = renderInShadow(
      <div data-testid='box'>
        <button type='button'>フォーカス対象</button>
      </div>
    );

    const box = result.shadowRoot.querySelector('[data-testid="box"]');
    const button = result.shadowRoot.querySelector('button');
    button?.focus();

    expect(getDeepActiveElement()).toBe(button);

    let inside = false;
    const listener = (event: Event) => {
      inside = isEventInside(event, box);
    };
    document.addEventListener('click', listener);
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    document.removeEventListener('click', listener);

    expect(inside).toBe(true);
    result.unmount();
  });

  it('applyHostileHostStyles の注入と解除が機能する', () => {
    const result = renderInShadow(<button type='button'>保護されたボタン</button>);
    const cleanup = result.applyHostileHostStyles();
    expect(document.head.querySelectorAll('style').length).toBe(1);
    cleanup();
    expect(document.head.querySelectorAll('style').length).toBe(0);
    result.unmount();
  });
});
