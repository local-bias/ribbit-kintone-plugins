// @vitest-environment happy-dom
import { renderInShadow } from '@repo/shadow-dom/testing';
import { atom, createStore, Provider } from 'jotai';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@konomi-app/kintone-utilities', () => ({
  onFileLoad: vi.fn(),
  storePluginConfig: vi.fn(async () => {}),
}));

import { registerConfigErrorAtom } from '../react/store-base';
import { DesignSystemConfigFooter } from './footer';

describe('DesignSystemConfigFooter', () => {
  it('updateAtom の非同期例外を onSave が await して ConfigFooter 側で捕捉し、unhandledrejection を起こさない', async () => {
    const store = createStore();
    const saveCalled = vi.fn();
    const updateAtom = atom(null, async () => {
      saveCalled();
      throw new Error('validation failed');
    });
    const noopAtom = atom(null, () => {});
    const importAtom = atom(null, async () => {});

    const rejections: unknown[] = [];
    const onRejection = (event: PromiseRejectionEvent) => {
      rejections.push(event.reason);
    };
    window.addEventListener('unhandledrejection', onRejection);
    try {
      const view = renderInShadow(
        <Provider store={store}>
          <DesignSystemConfigFooter
            resetAtom={noopAtom}
            exportAtom={noopAtom}
            importAtom={importAtom}
            updateAtom={updateAtom}
          />
        </Provider>
      );

      const saveBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('設定を保存')
      );
      expect(saveBtn).toBeTruthy();

      await act(async () => {
        saveBtn?.click();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(saveCalled).toHaveBeenCalledTimes(1);
      expect(rejections).toEqual([]);
      view.unmount();
    } finally {
      window.removeEventListener('unhandledrejection', onRejection);
    }
  });

  it('復元エラーが存在する場合は警告を表示して保存ボタンを無効化し、エラー解消後に有効化する', () => {
    const store = createStore();
    const configErrorAtom = atom<Error | null>(new Error('broken config'));
    const updateAtom = atom(null, async () => {});
    const noopAtom = atom(null, () => {});
    const importAtom = atom(null, async () => {});
    registerConfigErrorAtom(updateAtom, configErrorAtom);

    const view = renderInShadow(
      <Provider store={store}>
        <DesignSystemConfigFooter
          resetAtom={noopAtom}
          exportAtom={noopAtom}
          importAtom={importAtom}
          updateAtom={updateAtom}
        />
      </Provider>
    );

    expect(view.shadowRoot.textContent).toContain('保存済み設定の復元に失敗しました');
    expect(view.shadowRoot.textContent).toContain('broken config');
    const saveBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('設定を保存')
    );
    expect(saveBtn?.disabled).toBe(true);

    act(() => {
      store.set(configErrorAtom, null);
    });
    expect(saveBtn?.disabled).toBe(false);
    expect(view.shadowRoot.textContent).not.toContain('保存済み設定の復元に失敗しました');
    view.unmount();
  });
});
