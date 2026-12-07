// @vitest-environment happy-dom
import { getYuruChara, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fieldPropertiesAtom } from '@/desktop/states/kintone';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import { allTableRowsAtom } from '@/desktop/states/records';
import { searchTextAtom } from '@/desktop/states/search-text';
import type { TableRow } from '@/desktop/static';
import { getNewCondition, getNewViewField } from '@/lib/plugin';
import RecordTableBody from './body';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** セルの描画回数を、セルが表示する値ごとに数える */
const cellRenders = vi.hoisted(() => new Map<string, number>());

vi.mock('./cell', () => ({
  default: ({ field }: { field: kintoneAPI.Field }) => {
    const value = String(field.value);
    cellRenders.set(value, (cellRenders.get(value) ?? 0) + 1);
    return <span>{value}</span>;
  },
}));
vi.mock('./cell-details-link', () => ({ default: () => null }));
vi.mock('#edition-desktop', async () => await import('@/edition/desktop-oss'));

const buildRow = (id: string, title: string, items: string[] = []): TableRow => ({
  record: {
    $id: { type: '__ID__', value: id },
    title: { type: 'SINGLE_LINE_TEXT', value: title },
    table: {
      type: 'SUBTABLE',
      value: items.map((item, i) => ({
        id: `${id}-${i}`,
        value: { item: { type: 'SINGLE_LINE_TEXT', value: item } },
      })),
    },
  } as kintoneAPI.RecordData,
  __quickSearch: getYuruChara(title),
  joined: {},
});

const totalCellRenders = () => [...cellRenders.values()].reduce((sum, count) => sum + count, 0);

describe('RecordTableBody', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof createStore>;

  const render = () =>
    act(() => {
      root.render(
        <Provider store={store}>
          <table>
            <RecordTableBody />
          </table>
        </Provider>
      );
    });

  const rowsOf = (recordId: string) =>
    [...container.querySelectorAll<HTMLElement>('tbody > tr')].filter(
      (row) => row.dataset.recordGroup === recordId
    );
  const cellOf = (recordId: string) => rowsOf(recordId)[0]?.querySelector('td') as HTMLElement;

  const hover = (target: Element, from: Element | null) =>
    act(() => {
      from?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: target }));
      target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: from }));
    });

  beforeEach(() => {
    cellRenders.clear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    store = createStore();
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      viewFields: [{ ...getNewViewField(), fieldCode: 'title' }],
      extractedInputs: [],
      joinConditions: [],
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('検索語が変わっても、表示が変わらない行は描画し直さない', () => {
    store.set(allTableRowsAtom, [
      buildRow('1', 'りんご'),
      buildRow('2', 'りんごジュース'),
      buildRow('3', 'みかん'),
    ]);
    render();
    expect(cellRenders.get('みかん')).toBe(1);
    cellRenders.clear();

    act(() => store.set(searchTextAtom, 'りんご'));

    expect(rowsOf('3')).toHaveLength(0);
    expect(rowsOf('1')).toHaveLength(1);
    expect(totalCellRenders()).toBe(0);
  });

  test('先頭の行が絞り込みで外れても、ゼブラの偶奇が変わらない行は描画し直さない', () => {
    store.set(allTableRowsAtom, [
      buildRow('1', 'orange'),
      buildRow('2', 'orange juice'),
      buildRow('3', 'apple'),
      buildRow('4', 'apple juice'),
    ]);
    render();
    cellRenders.clear();

    // 先頭の2行が外れ、残る行の位置は2つずつずれる(偶奇は変わらない)
    act(() => store.set(searchTextAtom, 'apple'));

    expect(rowsOf('1')).toHaveLength(0);
    expect(rowsOf('3')[0]?.dataset.recordZebra).toBe('odd');
    expect(totalCellRenders()).toBe(0);
  });

  test('行をホバーすると属性を付け、行は描画し直さない', () => {
    store.set(allTableRowsAtom, [buildRow('1', 'りんご'), buildRow('2', 'みかん')]);
    render();
    cellRenders.clear();

    hover(cellOf('1'), null);
    expect(rowsOf('1')[0]?.hasAttribute('data-record-hovered')).toBe(true);
    expect(rowsOf('2')[0]?.hasAttribute('data-record-hovered')).toBe(false);

    hover(cellOf('2'), cellOf('1'));
    expect(rowsOf('1')[0]?.hasAttribute('data-record-hovered')).toBe(false);
    expect(rowsOf('2')[0]?.hasAttribute('data-record-hovered')).toBe(true);

    // tbody の外へ出ると解除する
    hover(document.body, cellOf('2'));
    expect(container.querySelector('[data-record-hovered]')).toBeNull();
    expect(totalCellRenders()).toBe(0);
  });

  test('サブテーブルで複数の<tr>になるレコードは、全ての<tr>をまとめてホバー表示する', () => {
    store.set(fieldPropertiesAtom('1'), {
      table: {
        type: 'SUBTABLE',
        code: 'table',
        label: 'テーブル',
        fields: { item: { type: 'SINGLE_LINE_TEXT', code: 'item', label: '品目' } },
      },
    } as unknown as kintoneAPI.FieldProperties);
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      viewFields: [
        { ...getNewViewField(), fieldCode: 'title' },
        { ...getNewViewField(), fieldCode: 'item' },
      ],
      extractedInputs: [],
      joinConditions: [],
    });
    store.set(allTableRowsAtom, [
      buildRow('1', 'りんご', ['A', 'B', 'C']),
      buildRow('2', 'みかん', ['D']),
    ]);
    render();
    expect(rowsOf('1')).toHaveLength(3);

    // 2行目以降の<tr>をホバーしても、レコードの全ての<tr>に属性が付く
    const subRowCell = rowsOf('1')[2]?.querySelector('td') as HTMLElement;
    hover(subRowCell, null);
    expect(rowsOf('1').map((row) => row.hasAttribute('data-record-hovered'))).toEqual([
      true,
      true,
      true,
    ]);
    expect(rowsOf('2')[0]?.hasAttribute('data-record-hovered')).toBe(false);

    hover(cellOf('2'), subRowCell);
    expect(rowsOf('1').some((row) => row.hasAttribute('data-record-hovered'))).toBe(false);
    expect(rowsOf('2')[0]?.hasAttribute('data-record-hovered')).toBe(true);
  });
});
