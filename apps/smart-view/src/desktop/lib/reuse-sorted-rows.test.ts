import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, test } from 'vitest';
import type { TableRow } from '../static';
import { reuseSortedRows } from './reuse-sorted-rows';

const buildRow = (id: string, fields: Record<string, kintoneAPI.Field>): TableRow => ({
  record: { $id: { type: '__ID__', value: id }, ...fields },
  __quickSearch: '',
  joined: {},
});
const num = (value: string): kintoneAPI.Field => ({ type: 'NUMBER', value });
const text = (value: string): kintoneAPI.Field => ({ type: 'SINGLE_LINE_TEXT', value });

describe('reuseSortedRows', () => {
  const a = buildRow('1', { price: num('10'), name: text('a') });
  const b = buildRow('2', { price: num('30'), name: text('b') });
  const c = buildRow('3', { price: num('20'), name: text('c') });
  const previous = { input: [a, b, c], output: [b, c, a] };

  test('入力が前回と同じなら、前回の結果を返す', () => {
    expect(reuseSortedRows(previous, previous.input, ['price'])).toBe(previous.output);
  });

  test('配列が別でも、行がすべて同じなら前回の結果の参照を返す', () => {
    expect(reuseSortedRows(previous, [a, b, c], ['price'])).toBe(previous.output);
  });

  test('キーが変わらない行の差し替えは、前回の結果の該当する行を差し替える', () => {
    const updatedC = buildRow('3', { price: num('20'), name: text('changed') });

    expect(reuseSortedRows(previous, [a, b, updatedC], ['price'])).toEqual([b, updatedC, a]);
  });

  test('複数のキーのいずれかが変わると、使い回さない', () => {
    const updatedC = buildRow('3', { price: num('20'), name: text('changed') });

    expect(reuseSortedRows(previous, [a, b, updatedC], ['price', 'name'])).toBeNull();
  });

  test('キーのフィールドの有無や型が変わると、使い回さない', () => {
    expect(reuseSortedRows(previous, [a, buildRow('2', {}), c], ['price'])).toBeNull();
    expect(
      reuseSortedRows(previous, [a, buildRow('2', { price: text('30') }), c], ['price'])
    ).toBeNull();
  });

  test('件数が変わると、使い回さない', () => {
    expect(reuseSortedRows(previous, [a, b], ['price'])).toBeNull();
  });
});
