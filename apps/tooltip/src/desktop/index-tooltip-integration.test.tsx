// @vitest-environment happy-dom
import {
  getPluginIntegrationApi,
  INDEX_TOOLTIP_INTEGRATION,
  type IndexTooltipApi,
} from '@repo/plugin';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createConfig, getNewCondition } from '@/lib/plugin';
import type { PluginCondition, PluginConfig } from '@/schema/plugin-config';
import { registerIndexTooltipIntegration } from './index-tooltip-integration';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { restorePluginConfigMock } = vi.hoisted(() => ({
  restorePluginConfigMock: vi.fn<() => PluginConfig>(),
}));

vi.mock('@/lib/plugin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/plugin')>()),
  restorePluginConfig: restorePluginConfigMock,
}));

const createCondition = (overrides: Partial<PluginCondition>): PluginCondition => ({
  ...getNewCondition(),
  label: '説明',
  targetEvents: ['index'],
  trigger: 'hover',
  ...overrides,
});

const setConditions = (conditions: PluginCondition[]) => {
  restorePluginConfigMock.mockReturnValue({ ...createConfig(), conditions });
};

const getMountedShadowRoot = (container: Element | null): ShadowRoot | null => {
  const shadowHost = container?.firstElementChild as HTMLElement | null;
  return shadowHost?.shadowRoot ?? null;
};

describe('registerIndexTooltipIntegration', () => {
  let handle: ReturnType<typeof registerIndexTooltipIntegration>;
  let host: HTMLElement;
  let slot: HTMLSlotElement;
  let unmounts: (() => void)[];

  const mount = (fieldCode: string, target: HTMLSlotElement = slot) => {
    let unmount: (() => void) | undefined;
    act(() => {
      unmount = handle.api.mountIndexTooltip(fieldCode, target);
    });
    if (unmount) {
      unmounts.push(unmount);
    }
    return unmount;
  };

  /** 破棄関数は React ルートの破棄を microtask に回すため、それが終わるまで待つ */
  const flushUnmount = () =>
    act(async () => {
      await Promise.resolve();
    });

  beforeEach(() => {
    restorePluginConfigMock.mockReset();
    unmounts = [];
    handle = registerIndexTooltipIntegration();

    host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    slot = document.createElement('slot');
    slot.name = 'tooltip-slot';
    shadowRoot.append(slot);
  });

  afterEach(async () => {
    for (const unmount of unmounts) {
      unmount();
    }
    await flushUnmount();
    handle.unregister();
    host.remove();
  });

  test('連携 API をバージョン付きで公開する', () => {
    const api = getPluginIntegrationApi<IndexTooltipApi>(INDEX_TOOLTIP_INTEGRATION.globalKey);
    expect(api).toBe(handle.api);
    expect(api?.version).toBe(INDEX_TOOLTIP_INTEGRATION.version);
  });

  test('ホストの light DOM にスロット割り当て要素を作り、内部 Shadow Root にタブ移動対象外で描画する', () => {
    setConditions([createCondition({ fieldCode: 'name' })]);

    const unmount = mount('name');

    expect(unmount).toBeTypeOf('function');
    const container = host.querySelector<HTMLElement>(':scope > span');
    expect(container?.slot).toBe('tooltip-slot');
    expect(['none', '0 0 auto']).toContain(container?.style.flex);

    const mountedShadow = getMountedShadowRoot(container);
    expect(mountedShadow).not.toBeNull();
    const button = mountedShadow?.querySelector('button');
    expect(button).not.toBeNull();
    expect(button?.getAttribute('tabindex')).toBe('-1');
    expect(button?.getAttribute('title')).toBe('');
  });

  test.each(['hover', 'click', 'focus'] as const)(
    'トリガー設定が %s でもトリガーボタンをタブ移動の対象外にする（focus はクリック表示になる）',
    (trigger) => {
      setConditions([createCondition({ fieldCode: 'name', useCommonDesign: false, trigger })]);

      mount('name');

      const container = host.querySelector<HTMLElement>(':scope > span');
      const button = getMountedShadowRoot(container)?.querySelector('button');
      expect(button).not.toBeNull();
      expect(button?.getAttribute('tabindex')).toBe('-1');
    }
  );

  test.each([
    ['無効な設定', createCondition({ fieldCode: 'name', enabled: false })],
    ['一覧が対象外の設定', createCondition({ fieldCode: 'name', targetEvents: ['detail'] })],
    ['別フィールドの設定', createCondition({ fieldCode: 'other' })],
  ])('%sしかない場合は何も描画しない', (_, condition) => {
    setConditions([condition]);

    expect(mount('name')).toBeUndefined();
    expect(host.childElementCount).toBe(0);
  });

  test('同じフィールドコードの設定が複数ある場合は先頭の設定を使う', () => {
    setConditions([
      createCondition({ fieldCode: 'name', enabled: false, useCommonDesign: false, emoji: '❌' }),
      createCondition({
        fieldCode: 'name',
        useCommonDesign: false,
        type: 'emoji',
        emoji: '🅰',
      }),
      createCondition({
        fieldCode: 'name',
        useCommonDesign: false,
        type: 'emoji',
        emoji: '🅱',
      }),
    ]);

    mount('name');

    const container = host.querySelector<HTMLElement>(':scope > span');
    const text = getMountedShadowRoot(container)?.textContent ?? '';
    expect(text).toContain('🅰');
    expect(text).not.toContain('🅱');
    expect(text).not.toContain('❌');
  });

  test('Shadow Root 外のスロットや名前のないスロットには描画しない', () => {
    setConditions([createCondition({ fieldCode: 'name' })]);
    const lightSlot = document.createElement('slot');
    lightSlot.name = 'light-slot';
    document.body.append(lightSlot);
    const unnamedSlot = document.createElement('slot');
    host.shadowRoot?.append(unnamedSlot);

    try {
      expect(mount('name', lightSlot)).toBeUndefined();
      expect(mount('name', unnamedSlot)).toBeUndefined();
      expect(host.childElementCount).toBe(0);
      expect(restorePluginConfigMock).not.toHaveBeenCalled();
    } finally {
      lightSlot.remove();
    }
  });

  test('設定は最初の描画時に一度だけ読み込む', () => {
    setConditions([createCondition({ fieldCode: 'name' })]);

    mount('name');
    mount('name');

    expect(restorePluginConfigMock).toHaveBeenCalledTimes(1);
    expect(host.childElementCount).toBe(2);
  });

  test('破棄関数で即座にスロットから外し、microtask で React ルートと要素を破棄する', async () => {
    setConditions([createCondition({ fieldCode: 'name' })]);
    mount('name');
    // このテストで破棄するので、afterEach の後片付けからは外す
    const unmount = unmounts.pop();
    const container = host.querySelector<HTMLElement>(':scope > span');
    const mountedShadow = getMountedShadowRoot(container);
    expect(mountedShadow?.querySelector('button')).not.toBeNull();

    unmount?.();
    // 同期時点ではスロット割り当て・表示だけ外し、microtask まで DOM 接続を維持する（同期 unmountDisconnected 回避）
    expect(container?.slot).toBe('');
    expect(container?.hidden).toBe(true);
    expect(container?.isConnected).toBe(true);

    await flushUnmount();

    expect(container?.isConnected).toBe(false);
    expect(container?.childElementCount).toBe(0);
  });
});
