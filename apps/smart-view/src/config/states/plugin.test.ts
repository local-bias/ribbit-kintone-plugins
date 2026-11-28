import { createStore } from '@repo/jotai';
import { describe, expect, test } from 'vitest';
import { handleViewFieldWidthChangeAtom, viewFieldsAtom } from './plugin';

describe('handleViewFieldWidthChangeAtom', () => {
  test('負の値を指定した場合は0に丸められる', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, '-100');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(0);
  });

  test('数値でない値を指定した場合は0になる', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, 'abc');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(0);
  });

  test('正の値を指定した場合はそのまま反映される', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, '150');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(150);
  });

  test('0を指定した場合は0のまま反映される', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, '0');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(0);
  });

  test('負の小数を指定した場合は0に丸められる', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, '-1.5');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(0);
  });

  test('Infinityを指定した場合は0になる', () => {
    const store = createStore();

    store.set(handleViewFieldWidthChangeAtom, 0, 'Infinity');

    expect(store.get(viewFieldsAtom)[0]!.width).toBe(0);
  });
});
