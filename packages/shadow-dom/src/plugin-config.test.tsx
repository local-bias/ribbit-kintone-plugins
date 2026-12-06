import { act, useEffect } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HOST_ATTRIBUTE } from './mount';
import { mountPluginConfig, renderPluginConfig } from './plugin-config';
import { getBaseStyleSheet } from './style-sheet';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.innerHTML = '';
});

/** config.html と同じく、読み込み中の表示が入った #settings を用意する */
const createSettings = (): HTMLElement => {
  const settings = document.createElement('section');
  settings.id = 'settings';
  settings.innerHTML = '<div class="before-load"><p>プラグインを読み込んでいます</p></div>';
  document.body.appendChild(settings);
  return settings;
};

describe('mountPluginConfig', () => {
  it('読み込み中の表示を取り除き、Shadow Root のホスト要素だけを置く', async () => {
    const settings = createSettings();

    const mount = mountPluginConfig({ container: settings, key: 'test-plugin' });
    await act(async () => mount.render(<p>config</p>));

    expect(settings.querySelector('.before-load')).toBeNull();
    expect(settings.children).toHaveLength(1);
    expect(settings.firstElementChild?.getAttribute(HOST_ATTRIBUTE)).toBe('test-plugin');
    expect(mount.shadowRoot.textContent).toBe('config');
  });

  it('同じ描画先で何度呼んでも、既存のマウントを返して状態を保つ', async () => {
    const settings = createSettings();
    const cleanup = vi.fn();
    const Probe = () => {
      useEffect(() => cleanup, []);
      return <p>config</p>;
    };

    const first = mountPluginConfig({ container: settings, key: 'test-plugin' });
    await act(async () => first.render(<Probe />));
    const second = mountPluginConfig({ container: settings, key: 'test-plugin' });
    await act(async () => second.render(<Probe />));

    expect(second).toBe(first);
    expect(settings.children).toHaveLength(1);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('共通のスタイルとフォントのスタイルの後ろに、渡したスタイルシートを入れる', () => {
    const settings = createSettings();
    const appSheet = new CSSStyleSheet();

    const mount = mountPluginConfig({
      container: settings,
      key: 'test-plugin',
      styleSheets: [appSheet],
    });

    const sheets = mount.shadowRoot.adoptedStyleSheets;
    expect(sheets).toHaveLength(3);
    expect(sheets[0]).toBe(getBaseStyleSheet());
    expect(sheets[2]).toBe(appSheet);
  });

  it('キーボードイベントは外に伝える（document で keydown を受けるライブラリを動かすため）', () => {
    const settings = createSettings();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);

    const mount = mountPluginConfig({ container: settings, key: 'test-plugin' });
    mount.shadowRoot.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true }));

    expect(outside).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', outside);
  });
});

describe('renderPluginConfig', () => {
  it('#settings 要素へ CSS 文字列付きで描画する', async () => {
    createSettings();

    let mount: ReturnType<typeof renderPluginConfig> | undefined;
    await act(async () => {
      mount = renderPluginConfig(<p>rendered-config</p>, {
        key: 'test-plugin',
        css: '.probe { color: red; }',
      });
    });

    expect(mount?.shadowRoot.textContent).toBe('rendered-config');
    expect(mount?.shadowRoot.adoptedStyleSheets).toHaveLength(3);
  });

  it('描画先要素が存在しない場合は指定メッセージで例外を投げる', () => {
    expect(() =>
      renderPluginConfig(<p>missing</p>, {
        key: 'test-plugin',
        errorMessage: 'カスタムルートエラー',
      })
    ).toThrow('カスタムルートエラー');
  });
});
