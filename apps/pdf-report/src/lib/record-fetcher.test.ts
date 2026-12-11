import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it, vi } from 'vitest';
import { fetchRecordsUpToLimit, stripTrailingLimitAndOffset } from './record-fetcher';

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
});
