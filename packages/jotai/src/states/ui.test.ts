import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';
import { handleLoadingEndAtom, handleLoadingStartAtom, loadingAtom } from './ui';

describe('loadingAtom / handleLoadingStartAtom / handleLoadingEndAtom', () => {
  it('並行実行カウントを追跡し、全処理完了で false に戻り、0 未満にはならない', () => {
    const store = createStore();
    expect(store.get(loadingAtom)).toBe(false);

    store.set(handleLoadingStartAtom);
    store.set(handleLoadingStartAtom);
    expect(store.get(loadingAtom)).toBe(true);

    store.set(handleLoadingEndAtom);
    expect(store.get(loadingAtom)).toBe(true);

    store.set(handleLoadingEndAtom);
    expect(store.get(loadingAtom)).toBe(false);

    // 余分な end 呼び出しでも負にならず、次の start で即 true になること
    store.set(handleLoadingEndAtom);
    expect(store.get(loadingAtom)).toBe(false);
    store.set(handleLoadingStartAtom);
    expect(store.get(loadingAtom)).toBe(true);
  });
});
