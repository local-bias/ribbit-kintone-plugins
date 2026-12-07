// @vitest-environment happy-dom
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  INDEX_TOOLTIP_INTEGRATION,
  type IndexTooltipApi,
  registerPluginIntegration,
} from '@repo/plugin';
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fieldPropertiesAtom, propertiesReadyAtom } from '@/desktop/states/kintone';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import { getNewCondition, getNewViewField } from '@/lib/plugin';
import RecordTableHead from './head';
import { IndexTooltipVisibilityContext } from './header-tooltip';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('RecordTableHead', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof createStore>;

  const render = (isVisible = true) =>
    act(() => {
      root.render(
        <Provider store={store}>
          <IndexTooltipVisibilityContext value={isVisible}>
            <table>
              <RecordTableHead />
            </table>
          </IndexTooltipVisibilityContext>
        </Provider>
      );
    });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    store = createStore();
    store.set(propertiesReadyAtom, true);
    store.set(fieldPropertiesAtom('1'), {
      fixed: { type: 'SINGLE_LINE_TEXT', code: 'fixed', label: '固定幅フィールド名' },
      auto: { type: 'SINGLE_LINE_TEXT', code: 'auto', label: '自動幅フィールド名' },
      custom: { type: 'SINGLE_LINE_TEXT', code: 'custom', label: '元の名前' },
    } as unknown as kintoneAPI.FieldProperties);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('幅指定ありの列のみ data-custom-width と title を付与し、ラベルを .header-label で包む', () => {
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      isEditable: false,
      isDeletable: false,
      viewFields: [
        { ...getNewViewField(), fieldCode: 'fixed', width: 120 },
        { ...getNewViewField(), fieldCode: 'auto', width: 0 },
        { ...getNewViewField(), fieldCode: 'custom', width: 80, displayName: '表示名の見出し' },
      ],
      extractedInputs: [],
      joinConditions: [],
    });

    render();

    const ths = [...container.querySelectorAll('thead th')];
    // 先頭は詳細リンク用の空 th
    expect(ths).toHaveLength(4);

    const [, fixedTh, autoTh, customTh] = ths;
    expect(fixedTh?.hasAttribute('data-custom-width')).toBe(true);
    expect(fixedTh?.getAttribute('title')).toBe('固定幅フィールド名');
    expect(fixedTh?.querySelector('.header-label')?.textContent).toBe('固定幅フィールド名');

    expect(autoTh?.hasAttribute('data-custom-width')).toBe(false);
    expect(autoTh?.hasAttribute('title')).toBe(false);
    expect(autoTh?.querySelector('.header-label')?.textContent).toBe('自動幅フィールド名');

    expect(customTh?.hasAttribute('data-custom-width')).toBe(true);
    expect(customTh?.getAttribute('title')).toBe('表示名の見出し');
    expect(customTh?.querySelector('.header-label')?.textContent).toBe('表示名の見出し');
  });

  test('フィールド定義読み込み前でも幅指定列に data-custom-width と title を付与する', () => {
    store.set(propertiesReadyAtom, false);
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      viewFields: [
        { ...getNewViewField(), fieldCode: 'fixed', width: 100 },
        { ...getNewViewField(), fieldCode: 'auto', width: -10 },
      ],
      extractedInputs: [],
      joinConditions: [],
    });

    render();

    const [, fixedTh, autoTh] = [...container.querySelectorAll('thead th')];
    expect(fixedTh?.hasAttribute('data-custom-width')).toBe(true);
    expect(fixedTh?.getAttribute('title')).toBe('fixed');
    expect(autoTh?.hasAttribute('data-custom-width')).toBe(false);
    expect(autoTh?.hasAttribute('title')).toBe(false);
  });

  test('ツールチップが後から登録されても表示名に関係なくフィールドコードで連携し、列を外すと破棄する', () => {
    const condition = {
      ...getNewCondition(),
      viewFields: [{ ...getNewViewField(), fieldCode: 'fixed', displayName: '任意の見出し' }],
    };
    store.set(pluginConditionAtom, condition);

    const shadowRoot = container.attachShadow({ mode: 'open' });
    act(() => root.unmount());
    root = createRoot(shadowRoot);
    render();
    expect(shadowRoot.querySelector('slot')).toBeNull();

    const unmountTooltip = vi.fn();
    const mountIndexTooltip = vi.fn(() => unmountTooltip);
    const register = () =>
      registerPluginIntegration<IndexTooltipApi>({
        ...INDEX_TOOLTIP_INTEGRATION,
        api: { version: INDEX_TOOLTIP_INTEGRATION.version, mountIndexTooltip },
      });
    let integration: ReturnType<typeof register> | undefined;

    try {
      act(() => {
        integration = register();
      });
      const slot = shadowRoot.querySelector('th slot');
      expect(slot).not.toBeNull();
      expect(mountIndexTooltip).toHaveBeenCalledExactlyOnceWith('fixed', slot);

      render(false);
      expect(unmountTooltip).toHaveBeenCalledTimes(1);
      expect(shadowRoot.querySelector('slot')).toBeNull();

      render();
      expect(mountIndexTooltip).toHaveBeenCalledTimes(2);

      act(() => store.set(pluginConditionAtom, { ...condition, viewFields: [] }));
      expect(unmountTooltip).toHaveBeenCalledTimes(2);
      expect(shadowRoot.querySelector('slot')).toBeNull();
    } finally {
      integration?.unregister();
    }
  });
});
