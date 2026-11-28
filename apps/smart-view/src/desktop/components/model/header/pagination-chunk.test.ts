import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore } from '@repo/jotai';
import type { ChangeEvent } from 'react';
import { describe, expect, test } from 'vitest';
import { paginationChunkAtom, paginationIndexAtom } from '@/desktop/states/pagination';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import { allTableRowsAtom, displayingTableRowsAtom } from '@/desktop/states/records';
import type { TableRow } from '@/desktop/static';
import { getNewCondition } from '@/lib/plugin';
import { handleChunkChangeAtom } from './pagination-chunk';

const createRow = (id: string): TableRow => ({
  record: { $id: { type: '__ID__', value: id } } as kintoneAPI.RecordData,
  __quickSearch: id,
  joined: {},
});

const changeEvent = (value: number) =>
  ({ target: { value: String(value) } }) as ChangeEvent<HTMLInputElement>;

describe('handleChunkChangeAtom', () => {
  test('表示件数を変えても、表示していたページの先頭の行を含むページを表示する', () => {
    const store = createStore();
    store.set(pluginConditionAtom, { ...getNewCondition(), extractedInputs: [] });
    store.set(
      allTableRowsAtom,
      [...Array(100)].map((_, i) => createRow(String(i + 1)))
    );
    store.set(paginationChunkAtom, 20);
    // 41〜60件目を表示中
    store.set(paginationIndexAtom, 3);

    store.set(handleChunkChangeAtom, changeEvent(40));

    expect(store.get(paginationIndexAtom)).toBe(2);
    expect(store.get(displayingTableRowsAtom)[0]?.record.$id?.value).toBe('41');
  });
});
