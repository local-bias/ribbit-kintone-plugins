import { getRecord, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore } from '@repo/jotai';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { TableRow } from '../static';
import { handleIframeCreateCloseAtom } from './create-mode';
import { allTableRowsAtom } from './records';

vi.mock('@/lib/auth', () => ({
  authentication: vi.fn(async () => ({ authorized: true })),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getRecord: vi.fn(),
  getAppId: vi.fn(() => 1),
}));

const buildRecord = (id: string, title: string) =>
  ({
    $id: { type: '__ID__', value: id },
    title: { type: 'SINGLE_LINE_TEXT', value: title },
  }) as kintoneAPI.RecordData;

const buildRow = (id: string, title: string): TableRow => ({
  record: buildRecord(id, title),
  __quickSearch: title,
  joined: {},
});

describe('handleIframeCreateCloseAtom', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  test('追加したレコードを取得して一覧の先頭に加え、既存の行の参照は変えない', async () => {
    const store = createStore();
    const rows = [buildRow('1', 'one'), buildRow('2', 'two')];
    store.set(allTableRowsAtom, rows);
    vi.mocked(getRecord).mockResolvedValue(buildRecord('3', '新規'));

    const added = await store.set(handleIframeCreateCloseAtom, { newRecordId: '3' });

    expect(added).toBe('3');
    const afterAdd = store.get(allTableRowsAtom);
    expect(afterAdd.map((row) => row.record.$id?.value)).toEqual(['3', '1', '2']);
    expect(afterAdd[0]?.__quickSearch).toContain('新規');
    expect(afterAdd[1]).toBe(rows[0]);
    expect(afterAdd[2]).toBe(rows[1]);
  });

  test('同じ ID の行が既にある場合は追加せず、一覧の参照も変えない', async () => {
    const store = createStore();
    const rows = [buildRow('1', 'one'), buildRow('3', '既存')];
    store.set(allTableRowsAtom, rows);
    vi.mocked(getRecord).mockResolvedValue(buildRecord('3', '新規'));

    await store.set(handleIframeCreateCloseAtom, { newRecordId: '3' });

    expect(store.get(allTableRowsAtom)).toBe(rows);
  });
});
