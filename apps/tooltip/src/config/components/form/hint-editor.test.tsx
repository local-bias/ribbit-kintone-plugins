// @vitest-environment happy-dom
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import {
  conditionContentModeAtom,
  conditionHtmlAtom,
  conditionLabelAtom,
} from '@/config/states/plugin';
import { HintEditor } from './hint-editor';

describe('HintEditor', () => {
  it('入力モードを SegmentedControl で切り替え、HTML モード移行時に既存テキストを引き継ぐ', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const store = createStore();
    store.set(conditionLabelAtom, '<p>入力のヒント</p>');
    store.set(conditionHtmlAtom, '');
    store.set(conditionContentModeAtom, 'richText');

    const container = document.createElement('div');
    const root = createRoot(container);
    try {
      act(() => {
        root.render(
          <Provider store={store}>
            <HintEditor />
          </Provider>
        );
      });

      const modeGroup = container.querySelector('[role="radiogroup"][aria-label="入力モード"]');
      expect(modeGroup).not.toBeNull();
      expect(modeGroup?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('richText');

      const htmlRadio = modeGroup?.querySelector<HTMLInputElement>('input[value="html"]');
      expect(htmlRadio).not.toBeNull();
      act(() => htmlRadio?.click());

      expect(store.get(conditionContentModeAtom)).toBe('html');
      expect(store.get(conditionHtmlAtom)).toBe('<p>入力のヒント</p>');
      expect(container.querySelector('textarea')?.value).toBe('<p>入力のヒント</p>');
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
