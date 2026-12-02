import { describe, expect, test, vi } from 'vitest';
import { fetchAllPaginated } from './cybozu';

describe('fetchAllPaginated', () => {
  test('1ページ未満で終わる場合は1回だけ呼び出す', async () => {
    const fetchPage = vi.fn(async () => [{ code: 'a' }, { code: 'b' }]);
    const result = await fetchAllPaginated(fetchPage, { pageSize: 100 });

    expect(result).toEqual([{ code: 'a' }, { code: 'b' }]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith({ offset: 0, size: 100 });
  });

  test('100件を超えるデータを複数ページに分けて全件取得する', async () => {
    const allItems = Array.from({ length: 250 }, (_, i) => ({ code: `u${i}` }));
    const fetchPage = vi.fn(async ({ offset, size }: { offset: number; size: number }) =>
      allItems.slice(offset, offset + size)
    );

    const result = await fetchAllPaginated(fetchPage, { pageSize: 100 });

    expect(result).toHaveLength(250);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenNthCalledWith(1, { offset: 0, size: 100 });
    expect(fetchPage).toHaveBeenNthCalledWith(2, { offset: 100, size: 100 });
    expect(fetchPage).toHaveBeenNthCalledWith(3, { offset: 200, size: 100 });
  });

  test('ちょうどページサイズ倍数のときは次ページが空で終了する', async () => {
    const allItems = Array.from({ length: 200 }, (_, i) => ({ code: `u${i}` }));
    const fetchPage = vi.fn(async ({ offset, size }: { offset: number; size: number }) =>
      allItems.slice(offset, offset + size)
    );

    const result = await fetchAllPaginated(fetchPage, { pageSize: 100 });

    expect(result).toHaveLength(200);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  test('maxPages上限に達したら打ち切る', async () => {
    const fetchPage = vi.fn(async ({ offset, size }: { offset: number; size: number }) =>
      Array.from({ length: size }, (_, i) => offset + i)
    );

    const result = await fetchAllPaginated(fetchPage, { pageSize: 10, maxPages: 3 });

    expect(result).toHaveLength(30);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });
});
