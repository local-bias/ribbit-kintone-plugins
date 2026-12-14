import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it, vi } from 'vitest';
import {
  buildCursorApiPath,
  type CursorApiClient,
  fetchAllMatchingRecords,
  fetchRecordsUpToLimit,
  splitFilterAndOrderBy,
  stripTrailingLimitAndOffset,
} from './record-fetcher';

const makeRecords = (ids: number[]): kintoneAPI.RecordData[] =>
  ids.map((id) => ({
    $id: { type: '__ID__', value: String(id) },
  })) as unknown as kintoneAPI.RecordData[];

describe('record-fetcher', () => {
  it('stripTrailingLimitAndOffset が order by を維持して limit/offset のみ除去する', () => {
    expect(
      stripTrailingLimitAndOffset(
        'ステータス in ("承認") order by 更新日時 desc limit 20 offset 40'
      )
    ).toBe('ステータス in ("承認") order by 更新日時 desc');
    expect(stripTrailingLimitAndOffset('limit 100 offset 0')).toBe('');
    expect(stripTrailingLimitAndOffset('order by $id asc')).toBe('order by $id asc');
  });

  it('fetchRecordsUpToLimit がソート順付きで上限まで取得し truncated を判定する', async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      records: Array.from({ length: 4 }, (_, i) => ({
        $id: { type: '__ID__', value: String(i + 1) },
      })) as unknown as kintoneAPI.RecordData[],
    });

    const result = await fetchRecordsUpToLimit({
      appId: '1',
      rawQuery: 'order by $id asc limit 20 offset 0',
      maxRecords: 3,
      fetchPage,
    });

    expect(result.records).toHaveLength(3);
    expect(result.truncated).toBe(true);
    expect(fetchPage).toHaveBeenCalledWith({
      app: '1',
      query: 'order by $id asc limit 4 offset 0',
      guestSpaceId: undefined,
    });
  });

  it('AbortSignal が中断された場合は即座に中止する', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchPage = vi.fn();

    await expect(
      fetchRecordsUpToLimit({
        appId: '1',
        rawQuery: '',
        maxRecords: 10,
        signal: controller.signal,
        fetchPage,
      })
    ).rejects.toThrow();
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('maxRecords が 500 の倍数で満杯取得された場合に次レコードの有無を1件プローブして truncated を判定する', async () => {
    const page500 = Array.from({ length: 500 }, (_, i) => ({
      $id: { type: '__ID__', value: String(i + 1) },
    })) as unknown as kintoneAPI.RecordData[];
    const probe1 = [
      { $id: { type: '__ID__', value: '501' } },
    ] as unknown as kintoneAPI.RecordData[];

    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ records: page500 })
      .mockResolvedValueOnce({ records: probe1 });

    const result = await fetchRecordsUpToLimit({
      appId: '1',
      rawQuery: 'order by $id asc',
      maxRecords: 500,
      fetchPage,
    });

    expect(result.records).toHaveLength(500);
    expect(result.truncated).toBe(true);
    expect(fetchPage).toHaveBeenNthCalledWith(2, {
      app: '1',
      query: 'order by $id asc limit 1 offset 500',
      guestSpaceId: undefined,
    });
  });

  it('splitFilterAndOrderBy が引用符内の order by を誤認せず外側の order by のみを分離する', () => {
    expect(
      splitFilterAndOrderBy('メモ like "order by テスト" and 数値 > 10 order by 更新日時 desc')
    ).toEqual({
      filter: 'メモ like "order by テスト" and 数値 > 10',
      orderBy: 'order by 更新日時 desc',
    });
    expect(splitFilterAndOrderBy('メモ = "order by のみ"')).toEqual({
      filter: 'メモ = "order by のみ"',
      orderBy: '',
    });
    expect(splitFilterAndOrderBy('order by $id asc')).toEqual({
      filter: '',
      orderBy: 'order by $id asc',
    });
    expect(splitFilterAndOrderBy('ステータス in ("承認")order by $id asc')).toEqual({
      filter: 'ステータス in ("承認")',
      orderBy: 'order by $id asc',
    });
  });

  it('buildCursorApiPath がゲストスペース時に /guest/{id} を二重付与しない', () => {
    const originalKintone = globalThis.kintone;
    const urlMock = vi.fn((path: string, detectGuestSpace?: boolean) =>
      detectGuestSpace ? path.replace(/^\/k\//, '/k/guest/7/') : `${path}.json`
    );
    (globalThis as unknown as { kintone: { api: { url: typeof urlMock } } }).kintone = {
      ...(originalKintone ?? {}),
      api: Object.assign(vi.fn(), { url: urlMock }),
    };

    try {
      expect(buildCursorApiPath('7')).toBe('/k/guest/7/v1/records/cursor.json');
      expect(urlMock).toHaveBeenCalledWith('/k/guest/7/v1/records/cursor', false);

      urlMock.mockClear();
      expect(buildCursorApiPath(undefined)).toBe('/k/guest/7/v1/records/cursor');
      expect(urlMock).toHaveBeenCalledWith('/k/v1/records/cursor', true);
    } finally {
      if (originalKintone === undefined) {
        delete (globalThis as { kintone?: unknown }).kintone;
      } else {
        globalThis.kintone = originalKintone;
      }
    }
  });

  it('fetchAllMatchingRecords がカーソル API で全ページ取得し、正常完了時は deleteCursor を呼ばない', async () => {
    const cursorClient: CursorApiClient = {
      createCursor: vi.fn().mockResolvedValue({ id: 'cur-1', totalCount: '3' }),
      getRecordsByCursor: vi
        .fn()
        .mockResolvedValueOnce({ records: makeRecords([1, 2]), next: true })
        .mockResolvedValueOnce({ records: makeRecords([3]), next: false }),
      deleteCursor: vi.fn().mockResolvedValue(undefined),
    };
    const onProgress = vi.fn();

    const result = await fetchAllMatchingRecords({
      appId: '10',
      rawQuery: 'ステータス in ("完了") order by 更新日時 desc limit 20 offset 0',
      cursorClient,
      onProgress,
    });

    expect(result).toEqual({
      records: makeRecords([1, 2, 3]),
      strategy: 'cursor',
      truncatedByOffsetLimit: false,
    });
    expect(cursorClient.createCursor).toHaveBeenCalledWith({
      app: '10',
      query: 'ステータス in ("完了") order by 更新日時 desc',
      size: 500,
      guestSpaceId: undefined,
    });
    expect(cursorClient.deleteCursor).not.toHaveBeenCalled();
    expect(onProgress).toHaveBeenNthCalledWith(1, { fetched: 2, total: 3, strategy: 'cursor' });
    expect(onProgress).toHaveBeenNthCalledWith(2, { fetched: 3, total: 3, strategy: 'cursor' });
  });

  it('カーソル取得途中でキャンセルされた場合、必ず deleteCursor を呼んで後処理する', async () => {
    const controller = new AbortController();
    const cursorClient: CursorApiClient = {
      createCursor: vi.fn().mockResolvedValue({ id: 'cur-abort', totalCount: '1000' }),
      getRecordsByCursor: vi.fn().mockImplementation(async () => {
        controller.abort();
        return { records: makeRecords([1, 2]), next: true };
      }),
      deleteCursor: vi.fn().mockResolvedValue(undefined),
    };

    await expect(
      fetchAllMatchingRecords({
        appId: '10',
        rawQuery: '',
        signal: controller.signal,
        cursorClient,
      })
    ).rejects.toThrow();

    expect(cursorClient.deleteCursor).toHaveBeenCalledWith({
      id: 'cur-abort',
      guestSpaceId: undefined,
    });
  });

  it('カーソル上限エラー（GAIA_TM12）時に $id 順 / ソート未指定なら ID シーク方式で全件取得へフォールバックする', async () => {
    const cursorClient: CursorApiClient = {
      createCursor: vi.fn().mockRejectedValue({ code: 'GAIA_TM12', message: 'cursor limit' }),
      getRecordsByCursor: vi.fn(),
      deleteCursor: vi.fn(),
    };

    const page1 = makeRecords(Array.from({ length: 500 }, (_, i) => i + 1));
    const page2 = makeRecords([501, 502]);
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ records: page1 })
      .mockResolvedValueOnce({ records: page2 });

    const result = await fetchAllMatchingRecords({
      appId: '10',
      rawQuery: '区分 = "A" order by $id asc limit 20 offset 0',
      cursorClient,
      fetchPage,
    });

    expect(result.strategy).toBe('id-seek');
    expect(result.truncatedByOffsetLimit).toBe(false);
    expect(result.records).toHaveLength(502);
    expect(fetchPage).toHaveBeenNthCalledWith(1, {
      app: '10',
      query: '(区分 = "A") order by $id asc limit 500',
      guestSpaceId: undefined,
    });
    expect(fetchPage).toHaveBeenNthCalledWith(2, {
      app: '10',
      query: '(区分 = "A") and $id > 500 order by $id asc limit 500',
      guestSpaceId: undefined,
    });
  });

  it('カーソル上限エラー時にカスタムソートがある場合は offset 方式へフォールバックし、上限超過を検知する', async () => {
    const cursorClient: CursorApiClient = {
      createCursor: vi.fn().mockRejectedValue({ code: 'GAIA_TM12', message: 'cursor limit' }),
      getRecordsByCursor: vi.fn(),
      deleteCursor: vi.fn(),
    };

    const fetchPage = vi.fn().mockResolvedValue({
      records: makeRecords([10, 20, 30, 40]),
    });

    const result = await fetchAllMatchingRecords({
      appId: '10',
      rawQuery: 'order by 更新日時 desc limit 20 offset 0',
      cursorClient,
      fetchPage,
      offsetLimitCap: 3,
    });

    expect(result.strategy).toBe('offset');
    expect(result.truncatedByOffsetLimit).toBe(true);
    expect(result.records).toHaveLength(3);
    expect(fetchPage).toHaveBeenCalledWith({
      app: '10',
      query: 'order by 更新日時 desc limit 4 offset 0',
      guestSpaceId: undefined,
    });
  });

  it('権限エラー等（GAIA_TM12 以外）はフォールバックせずそのままエラーを送出する', async () => {
    const permissionError = { code: 'CB_NO02', message: '権限がありません' };
    const cursorClient: CursorApiClient = {
      createCursor: vi.fn().mockRejectedValue(permissionError),
      getRecordsByCursor: vi.fn(),
      deleteCursor: vi.fn(),
    };
    const fetchPage = vi.fn();

    await expect(
      fetchAllMatchingRecords({
        appId: '10',
        rawQuery: '',
        cursorClient,
        fetchPage,
      })
    ).rejects.toBe(permissionError);

    expect(fetchPage).not.toHaveBeenCalled();
  });
});
