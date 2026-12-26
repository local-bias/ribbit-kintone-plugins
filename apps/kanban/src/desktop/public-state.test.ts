import { store } from '@repo/jotai';
import { afterEach, describe, expect, it } from 'vitest';
import { getNewCondition } from '@/schema/plugin-config';
import { collapsedLanesState, maximizedState } from './lib/view-state';
import {
  collapsedLaneKeysAtom,
  currentConditionAtom,
  isMaximizedAtom,
  kanbanAppIdAtom,
  toggleLaneAtom,
  toggleMaximizedAtom,
} from './public-state';

describe('一覧ごとの表示状態', () => {
  afterEach(() => {
    store.set(collapsedLaneKeysAtom, []);
    store.set(isMaximizedAtom, false);
    store.set(currentConditionAtom, null);
  });

  it('折りたたみを切り替え、表示中の一覧の状態として保存する', () => {
    store.set(kanbanAppIdAtom, 7);
    store.set(currentConditionAtom, { ...getNewCondition(), viewId: '5' });

    store.set(toggleLaneAtom, '完了');
    expect(store.get(collapsedLaneKeysAtom)).toEqual(['完了']);
    expect(collapsedLanesState.load({ appId: 7, viewId: '5' })).toEqual(['完了']);

    store.set(toggleLaneAtom, '完了');
    expect(collapsedLanesState.load({ appId: 7, viewId: '5' })).toEqual([]);
  });

  it('全画面表示を切り替え、表示中の一覧の状態として保存する', () => {
    store.set(kanbanAppIdAtom, 7);
    store.set(currentConditionAtom, { ...getNewCondition(), viewId: '5' });

    store.set(toggleMaximizedAtom);
    expect(store.get(isMaximizedAtom)).toBe(true);
    expect(maximizedState.load({ appId: 7, viewId: '5' })).toBe(true);

    store.set(toggleMaximizedAtom);
    expect(maximizedState.load({ appId: 7, viewId: '5' })).toBe(false);
  });
});
