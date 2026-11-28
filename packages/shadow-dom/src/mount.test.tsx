import styled from '@emotion/styled';
import { act, useEffect } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { usePortalContainer, useShadowRootContext } from './context';
import { HOST_ATTRIBUTE, mountShadowApp, PORTAL_CLASS_NAME, ROOT_CLASS_NAME } from './mount';
import { createStyleSheet, getBaseStyleSheet } from './style-sheet';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

const createContainer = (): HTMLElement => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  return container;
};

const findHosts = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll<HTMLElement>(`[${HOST_ATTRIBUTE}]`));

describe('mountShadowApp', () => {
  it('カスタム要素ではなく div をホストにして、open な Shadow Root を作る', () => {
    const container = createContainer();

    const mount = mountShadowApp({ container, key: 'test-plugin' });

    expect(mount.host.tagName).toBe('DIV');
    expect(mount.host.getAttribute(HOST_ATTRIBUTE)).toBe('test-plugin');
    expect(mount.host.parentElement).toBe(container);
    expect(mount.host.shadowRoot).toBe(mount.shadowRoot);
  });

  it('共通のスタイルシートの後ろに、指定したスタイルシートを追加する', () => {
    const container = createContainer();
    const extra = createStyleSheet('.extra { color: red; }');

    const mount = mountShadowApp({ container, key: 'test-plugin', styleSheets: [extra] });

    expect(mount.shadowRoot.adoptedStyleSheets).toEqual([getBaseStyleSheet(), extra]);
  });

  it('描画したノードを Shadow Root 内の .rb-root に入れる', async () => {
    const container = createContainer();
    const mount = mountShadowApp({ container, key: 'test-plugin' });

    await act(async () => mount.render(<p>hello</p>));

    const appElement = mount.shadowRoot.querySelector(`.${ROOT_CLASS_NAME}`);
    expect(appElement?.textContent).toBe('hello');
    expect(container.querySelector('p')).toBeNull();
  });

  it('同じコンテナとキーで何度呼んでも、ホスト要素と Shadow Root は1つだけ', async () => {
    const container = createContainer();

    const first = mountShadowApp({ container, key: 'test-plugin' });
    await act(async () => first.render(<p>first</p>));
    const second = mountShadowApp({ container, key: 'test-plugin' });
    await act(async () => second.render(<p>second</p>));

    expect(second).toBe(first);
    expect(findHosts(container)).toHaveLength(1);
    expect(second.shadowRoot.textContent).toBe('second');
  });

  it('キーが違えば別のホスト要素を作る', () => {
    const container = createContainer();

    const a = mountShadowApp({ container, key: 'plugin-a' });
    const b = mountShadowApp({ container, key: 'plugin-b' });

    expect(a).not.toBe(b);
    expect(findHosts(container)).toHaveLength(2);
  });

  it('unmount でホスト要素を取り除き、次の呼び出しでは作り直す', async () => {
    const container = createContainer();
    const first = mountShadowApp({ container, key: 'test-plugin' });
    await act(async () => first.render(<p>first</p>));

    await act(async () => first.unmount());

    expect(findHosts(container)).toHaveLength(0);
    const second = mountShadowApp({ container, key: 'test-plugin' });
    expect(second).not.toBe(first);
    expect(findHosts(container)).toHaveLength(1);
  });

  it('unmount 後の render は何もしない', async () => {
    const container = createContainer();
    const mount = mountShadowApp({ container, key: 'test-plugin' });
    await act(async () => mount.unmount());

    expect(() => mount.render(<p>after</p>)).not.toThrow();
  });

  it('ページから切り離されたホスト要素の React ルートは、次のマウント時に片付ける', async () => {
    const cleanup = vi.fn();
    const Probe = () => {
      useEffect(() => cleanup, []);
      return null;
    };
    const oldContainer = createContainer();
    const oldMount = mountShadowApp({ container: oldContainer, key: 'test-plugin' });
    await act(async () => oldMount.render(<Probe />));

    // kintone がスペースごと作り直した状況を再現する
    oldContainer.remove();
    const newContainer = createContainer();
    await act(async () => {
      mountShadowApp({ container: newContainer, key: 'test-plugin' });
    });

    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(findHosts(newContainer)).toHaveLength(1);
  });

  it('キーボードイベントはホスト要素より外に伝わらないが、Shadow Root の中には届く', async () => {
    const container = createContainer();
    const outside = vi.fn();
    const inside = vi.fn();
    document.addEventListener('keydown', outside);
    const mount = mountShadowApp({ container, key: 'test-plugin' });
    await act(async () => mount.render(<input onKeyDown={inside} />));

    const input = mount.shadowRoot.querySelector('input');
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, composed: true }));

    expect(inside).toHaveBeenCalledTimes(1);
    expect(outside).not.toHaveBeenCalled();
    document.removeEventListener('keydown', outside);
  });

  it('isolateKeyboardEvents: false なら、キーボードイベントを止めない', () => {
    const container = createContainer();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    const mount = mountShadowApp({ container, key: 'test-plugin', isolateKeyboardEvents: false });

    mount.shadowRoot.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true }));

    expect(outside).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', outside);
  });

  it("isolateKeyboardEvents: 'editable' なら、入力欄で起きたキーボードイベントだけを止める", async () => {
    const container = createContainer();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    const mount = mountShadowApp({
      container,
      key: 'test-plugin',
      isolateKeyboardEvents: 'editable',
    });
    await act(async () =>
      mount.render(
        <>
          <input />
          <textarea />
          <div role='combobox' tabIndex={0} aria-controls='list' aria-expanded={false} />
          <button type='button'>drag handle</button>
        </>
      )
    );
    const dispatchKeydown = (selector: string) =>
      mount.shadowRoot
        .querySelector(selector)
        ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, composed: true }));

    dispatchKeydown('input');
    dispatchKeydown('textarea');
    dispatchKeydown('[role="combobox"]');
    expect(outside).not.toHaveBeenCalled();

    dispatchKeydown('button');
    expect(outside).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', outside);
  });

  it('emotion のスタイルを document.head ではなく Shadow Root に入れる', async () => {
    const container = createContainer();
    const Box = styled.div`
      color: rgb(1, 2, 3);
    `;
    const mount = mountShadowApp({ container, key: 'test-plugin' });

    await act(async () => mount.render(<Box>styled</Box>));

    expect(mount.shadowRoot.querySelector('style[data-emotion]')).not.toBeNull();
    expect(document.head.querySelector('style[data-emotion]')).toBeNull();
  });

  it('Context から Shadow Root とポータル用の要素を取得できる', async () => {
    const container = createContainer();
    const captured: { portal?: HTMLElement; shadowRoot?: ShadowRoot } = {};
    const Probe = () => {
      captured.portal = usePortalContainer();
      captured.shadowRoot = useShadowRootContext()?.shadowRoot;
      return null;
    };
    const mount = mountShadowApp({ container, key: 'test-plugin' });

    await act(async () => mount.render(<Probe />));

    expect(captured.shadowRoot).toBe(mount.shadowRoot);
    expect(captured.portal?.className).toBe(PORTAL_CLASS_NAME);
    // MUI はポータル先の親が DocumentFragment のとき body をスクロールロックするため、Shadow Root の直下に置く
    expect(captured.portal?.parentNode).toBe(mount.shadowRoot);
  });
});
