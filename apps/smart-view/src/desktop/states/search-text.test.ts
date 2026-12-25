// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { URL_SEARCH_PARAMS_TEXT, URL_SYNC_DEBOUNCE_MS } from '@/lib/constants';
import { store } from '@/lib/store';
import { searchTextAtom } from './search-text';

const getUrlSearchText = (): string | null =>
  new URLSearchParams(location.search).get(URL_SEARCH_PARAMS_TEXT);

const resetUrlSearchText = () => {
  const url = new URL(location.href);
  url.searchParams.delete(URL_SEARCH_PARAMS_TEXT);
  history.replaceState(null, '', url.toString());
};

const waitForUrlSync = () =>
  new Promise((resolve) => setTimeout(resolve, URL_SYNC_DEBOUNCE_MS + 100));

// URL同期は `@/lib/store` のグローバルストアを購読しているため、グローバルストアに対して検証する
describe('searchTextAtom のURL同期', () => {
  beforeEach(() => {
    resetUrlSearchText();
    store.set(searchTextAtom, '');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    resetUrlSearchText();
    store.set(searchTextAtom, '');
  });

  test('検索テキストは即時ではなくデバウンス後にURLへ反映される', async () => {
    store.set(searchTextAtom, 'かえる');

    // history.replaceState の呼び出し回数制限対策として、同期は遅延される
    expect(getUrlSearchText()).toBeNull();

    await waitForUrlSync();
    expect(getUrlSearchText()).toBe('かえる');
  });

  test('連続入力では最後の値だけがURLへ反映される', async () => {
    store.set(searchTextAtom, 'か');
    store.set(searchTextAtom, 'かえ');
    store.set(searchTextAtom, 'かえる音');

    await waitForUrlSync();
    expect(getUrlSearchText()).toBe('かえる音');
  });

  test('検索テキストを空にするとURLからパラメータが削除される', async () => {
    store.set(searchTextAtom, 'かえる');
    await waitForUrlSync();
    expect(getUrlSearchText()).toBe('かえる');

    store.set(searchTextAtom, '');
    await waitForUrlSync();
    expect(getUrlSearchText()).toBeNull();
  });

  test('デバウンス完了前に元のURL状態へ戻した場合は history.replaceState を呼ばない', async () => {
    const replaceStateSpy = vi.spyOn(history, 'replaceState');
    try {
      store.set(searchTextAtom, '一時入力');
      store.set(searchTextAtom, '');
      await waitForUrlSync();
      expect(replaceStateSpy).not.toHaveBeenCalled();
    } finally {
      replaceStateSpy.mockRestore();
    }
  });

  test('デバウンス待機中に location が破棄されても ReferenceError にならない', () => {
    vi.useFakeTimers();
    store.set(searchTextAtom, '破棄テスト');
    vi.stubGlobal('location', undefined);
    expect(() => vi.advanceTimersByTime(URL_SYNC_DEBOUNCE_MS)).not.toThrow();
  });
});
