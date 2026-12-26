import { store } from '@repo/jotai';
import { afterEach, describe, expect, it } from 'vitest';
import { getNewCondition } from '@/schema/plugin-config';
import { loadCollapsedLanes } from './lib/collapsed-lanes';
import {
  collapsedLaneKeysAtom,
  currentConditionAtom,
  kanbanAppIdAtom,
  toggleLaneAtom,
} from './public-state';

describe('toggleLaneAtom', () => {
  afterEach(() => {
    store.set(collapsedLaneKeysAtom, []);
    store.set(currentConditionAtom, null);
  });

  it('折りたたみを切り替え、表示中の一覧の状態として保存する', () => {
    store.set(kanbanAppIdAtom, 7);
    store.set(currentConditionAtom, { ...getNewCondition(), viewId: '5' });

    store.set(toggleLaneAtom, '完了');
    expect(store.get(collapsedLaneKeysAtom)).toEqual(['完了']);
    expect(loadCollapsedLanes({ appId: 7, viewId: '5' })).toEqual(['完了']);

    store.set(toggleLaneAtom, '完了');
    expect(loadCollapsedLanes({ appId: 7, viewId: '5' })).toEqual([]);
  });
});
