import { getViews } from '@konomi-app/kintone-utilities';
import { createStore } from '@repo/jotai';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@/lib/i18n';
import { allAppViewsAtom, allAppViewsErrorMessageAtom } from './kintone';

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getViews: vi.fn(),
}));

const getViewsMock = vi.mocked(getViews);

const subscribe = (store: ReturnType<typeof createStore>) =>
  store.sub(allAppViewsErrorMessageAtom, () => {});

afterEach(() => {
  getViewsMock.mockReset();
});

describe('allAppViewsErrorMessageAtom', () => {
  test('一覧の取得中はnullを返す', () => {
    getViewsMock.mockReturnValue(new Promise(() => {}));
    const store = createStore();
    const unsubscribe = subscribe(store);

    expect(store.get(allAppViewsErrorMessageAtom)).toBeNull();

    unsubscribe();
  });

  test('一覧の取得に成功した場合はnullを返す', async () => {
    getViewsMock.mockResolvedValue({ views: {}, revision: '1' });
    const store = createStore();
    const unsubscribe = subscribe(store);

    await expect(store.get(allAppViewsAtom)).resolves.toEqual({});
    await vi.waitFor(() => {
      expect(store.get(allAppViewsErrorMessageAtom)).toBeNull();
    });

    unsubscribe();
  });

  test('一覧の取得に失敗した場合はエラーメッセージを返す', async () => {
    getViewsMock.mockRejectedValue(new Error('一覧の取得に失敗'));
    const store = createStore();
    const unsubscribe = subscribe(store);

    await vi.waitFor(() => {
      expect(store.get(allAppViewsErrorMessageAtom)).toBe('一覧の取得に失敗');
    });

    unsubscribe();
  });

  test('message を持つオブジェクトで失敗した場合はそのメッセージを返す', async () => {
    getViewsMock.mockRejectedValue({ message: 'APIエラー' });
    const store = createStore();
    const unsubscribe = subscribe(store);

    await vi.waitFor(() => {
      expect(store.get(allAppViewsErrorMessageAtom)).toBe('APIエラー');
    });

    unsubscribe();
  });

  test('文字列で失敗した場合はその文字列を返す', async () => {
    getViewsMock.mockRejectedValue('文字列のエラー');
    const store = createStore();
    const unsubscribe = subscribe(store);

    await vi.waitFor(() => {
      expect(store.get(allAppViewsErrorMessageAtom)).toBe('文字列のエラー');
    });

    unsubscribe();
  });

  test('不明な値で失敗した場合は既定のエラーメッセージを返す', async () => {
    getViewsMock.mockRejectedValue(42);
    const store = createStore();
    const unsubscribe = subscribe(store);

    await vi.waitFor(() => {
      expect(store.get(allAppViewsErrorMessageAtom)).toBe(
        t('config.error.appViewsRetrievalFailedError')
      );
    });

    unsubscribe();
  });
});
