// @vitest-environment happy-dom
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { conditionUseCommonDesignAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { ConditionDesignSection } from './index';

vi.mock('@emoji-mart/react', () => ({
  default: () => null,
}));

describe('ConditionDesignSection', () => {
  it('共通デザインと個別設定を SegmentedControl で切り替えられる', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const store = createStore();
    store.set(conditionUseCommonDesignAtom, true);

    const container = document.createElement('div');
    const root = createRoot(container);
    try {
      act(() => {
        root.render(
          <Provider store={store}>
            <ConditionDesignSection />
          </Provider>
        );
      });

      const group = container.querySelector('[role="radiogroup"][aria-label="デザイン設定"]');
      expect(group).not.toBeNull();
      expect(group?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('common');
      expect(container.textContent).toContain('共通設定を編集する');
      expect(container.querySelector('[role="radiogroup"][aria-label="表示タイプ"]')).toBeNull();

      const customRadio = group?.querySelector<HTMLInputElement>('input[value="custom"]');
      expect(customRadio).not.toBeNull();
      act(() => customRadio?.click());

      expect(store.get(conditionUseCommonDesignAtom)).toBe(false);
      expect(container.textContent).not.toContain('共通設定を編集する');
      expect(
        container.querySelector('[role="radiogroup"][aria-label="表示タイプ"]')
      ).not.toBeNull();

      const commonRadio = group?.querySelector<HTMLInputElement>('input[value="common"]');
      act(() => commonRadio?.click());
      expect(store.get(conditionUseCommonDesignAtom)).toBe(true);

      const editCommonButton = Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('共通設定を編集する')
      );
      expect(editCommonButton).toBeDefined();
      act(() => editCommonButton?.click());
      expect(store.get(selectedConditionIdAtom)).toBeNull();
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
