import { describe, expect, test } from 'vitest';
import { updateItemsById } from './update-items-by-id';

type Item = { id: string; value: number };

const getId = (item: Item) => item.id;
const setValue = (item: Item, value: number): Item => ({ ...item, value });

describe('updateItemsById', () => {
  test('指定したIDの要素だけを差し替え、他の要素の参照を保つ', () => {
    const items: Item[] = [
      { id: '1', value: 1 },
      { id: '2', value: 2 },
      { id: '3', value: 3 },
    ];

    const result = updateItemsById(items, new Map([['2', 20]]), getId, setValue);

    expect(result).not.toBe(items);
    expect(result).toEqual([
      { id: '1', value: 1 },
      { id: '2', value: 20 },
      { id: '3', value: 3 },
    ]);
    expect(result[0]).toBe(items[0]);
    expect(result[2]).toBe(items[2]);
    // 元の配列は変更しない
    expect(items[1]).toEqual({ id: '2', value: 2 });
  });

  test('複数のIDを1回の走査でまとめて差し替える', () => {
    const items: Item[] = [
      { id: '1', value: 1 },
      { id: '2', value: 2 },
      { id: '3', value: 3 },
    ];

    const result = updateItemsById(
      items,
      new Map([
        ['3', 30],
        ['1', 10],
      ]),
      getId,
      setValue
    );

    expect(result.map(({ value }) => value)).toEqual([10, 2, 30]);
    expect(result[1]).toBe(items[1]);
  });

  test('対象が見つからない場合は、元の配列をそのまま返す', () => {
    const items: Item[] = [{ id: '1', value: 1 }];

    expect(updateItemsById(items, new Map([['9', 90]]), getId, setValue)).toBe(items);
    expect(updateItemsById(items, new Map(), getId, setValue)).toBe(items);
  });

  test('差し替え後の要素が元と同じ参照なら、元の配列をそのまま返す', () => {
    const items: Item[] = [{ id: '1', value: 1 }];

    expect(updateItemsById(items, new Map([['1', 0]]), getId, (item) => item)).toBe(items);
  });

  test('見つかった要素のIDを onUpdated で通知する', () => {
    const items: Item[] = [
      { id: '1', value: 1 },
      { id: '2', value: 2 },
    ];
    const found: string[] = [];

    updateItemsById(
      items,
      new Map([
        ['2', 20],
        ['9', 90],
      ]),
      getId,
      setValue,
      (id) => found.push(id)
    );

    expect(found).toEqual(['2']);
  });
});
