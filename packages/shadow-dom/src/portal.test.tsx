import styled from '@emotion/styled';
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { mountShadowApp, ROOT_CLASS_NAME } from './mount';
import { ShadowPortal } from './portal';
import { createStyleSheet, getBaseStyleSheet } from './style-sheet';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

const Red = styled.span`
  color: red;
`;

const setup = () => {
  const container = document.createElement('div');
  const toolbar = document.createElement('div');
  const host = document.createElement('span');
  toolbar.append(host);
  document.body.append(container, toolbar);
  const mount = mountShadowApp({ container, key: 'test-plugin' });
  return { host, mount };
};

describe('ShadowPortal', () => {
  it('外側の要素に Shadow Root を付け、その中に描画する', async () => {
    const { host, mount } = setup();

    await act(async () =>
      mount.render(
        <ShadowPortal host={host} cacheKey='test-portal'>
          <p>button</p>
        </ShadowPortal>
      )
    );

    expect(host.shadowRoot?.querySelector(`.${ROOT_CLASS_NAME} p`)?.textContent).toBe('button');
    expect(host.querySelector('p')).toBeNull();
    expect(mount.shadowRoot.querySelector('p')).toBeNull();
  });

  it('emotion のスタイルを、プラグインの Shadow Root や document.head ではなく、ホスト要素の Shadow Root に入れる', async () => {
    const { host, mount } = setup();

    await act(async () =>
      mount.render(
        <ShadowPortal host={host} cacheKey='test-portal'>
          <Red>red</Red>
        </ShadowPortal>
      )
    );

    const styleText = (root: ParentNode) =>
      Array.from(root.querySelectorAll('style'))
        .map((style) => style.textContent)
        .join('');
    expect(styleText(host.shadowRoot as ShadowRoot)).toContain('color:red');
    expect(styleText(mount.shadowRoot)).not.toContain('color:red');
    expect(styleText(document.head)).not.toContain('color:red');
  });

  it('共通のスタイルシートの後ろに、指定したスタイルシートを追加する', async () => {
    const { host, mount } = setup();
    const extra = createStyleSheet(':host { color: red; }');

    await act(async () =>
      mount.render(
        <ShadowPortal host={host} cacheKey='test-portal' styleSheets={[extra]}>
          <p>button</p>
        </ShadowPortal>
      )
    );

    expect(host.shadowRoot?.adoptedStyleSheets).toEqual([getBaseStyleSheet(), extra]);
  });

  it('再マウントしても Shadow Root を作り直さず、同じ描画先を使う', async () => {
    const { host, mount } = setup();
    const render = (visible: boolean) =>
      act(async () =>
        mount.render(
          visible ? (
            <ShadowPortal host={host} cacheKey='test-portal'>
              <p>button</p>
            </ShadowPortal>
          ) : null
        )
      );

    await render(true);
    const shadowRoot = host.shadowRoot;
    await render(false);
    expect(shadowRoot?.querySelector('p')).toBeNull();
    await render(true);

    expect(host.shadowRoot).toBe(shadowRoot);
    expect(shadowRoot?.querySelectorAll(`.${ROOT_CLASS_NAME}`)).toHaveLength(1);
    expect(shadowRoot?.querySelector('p')?.textContent).toBe('button');
  });
});
