import { describe, expect, test } from 'vitest';
import { URL_SEARCH_PARAMS_TEXT, URL_SYNC_DEBOUNCE_MS } from '@/lib/statics';
import { store } from '@/lib/store';
import { searchTextAtom } from './search-text';

const getUrlSearchText = (): string | null =>
  new URLSearchParams(location.search).get(URL_SEARCH_PARAMS_TEXT);

const waitForUrlSync = () =>
  new Promise((resolve) => setTimeout(resolve, URL_SYNC_DEBOUNCE_MS + 100));

// URL同期は `@/lib/store` のグローバルストアを購読しているため、グローバルストアに対して検証する
describe('searchTextAtom のURL同期', () => {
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
});
