import { createStore } from '@repo/jotai';
import { produce } from 'immer';
import { beforeEach, describe, expect, test } from 'vitest';
import type { BulkBridgeUser } from '@/schema/plugin-config';
import { getCommonPropertyState, pluginConfigAtom } from './plugin';

const bulkBridgeUsersAtom = getCommonPropertyState('bulkBridgeUsers');
const showResultAtom = getCommonPropertyState('showResult');

let store: ReturnType<typeof createStore>;

beforeEach(() => {
  store = createStore();
  store.set(pluginConfigAtom, (current) => ({
    ...current,
    common: {
      ...current.common,
      showResult: false,
      bulkBridgeUsers: [{ type: 'user', code: '' }],
    },
  }));
});

describe('getCommonPropertyState', () => {
  test('共通設定の値を読み取れる', () => {
    expect(store.get(showResultAtom)).toBe(false);
    expect(store.get(bulkBridgeUsersAtom)).toEqual([{ type: 'user', code: '' }]);
  });

  test('値を直接設定できる', () => {
    store.set(showResultAtom, true);

    expect(store.get(showResultAtom)).toBe(true);
    expect(store.get(pluginConfigAtom).common.showResult).toBe(true);
  });

  test('更新関数を渡した場合は現在の値に適用する', () => {
    store.set(showResultAtom, (current) => !current);

    expect(store.get(showResultAtom)).toBe(true);
  });

  test('immerのレシピを渡しても値が関数にならない', () => {
    // 一括連携可能なユーザーの種別変更で使用するパターンの回帰テスト
    store.set(
      bulkBridgeUsersAtom,
      produce((draft: BulkBridgeUser[]) => {
        const target = draft[0];
        if (!target) {
          return;
        }
        target.type = 'group';
        target.code = '';
      })
    );

    const users = store.get(bulkBridgeUsersAtom);
    expect(Array.isArray(users)).toBe(true);
    expect(users).toEqual([{ type: 'group', code: '' }]);
  });

  test('同じキーに対しては同じatomを返す', () => {
    expect(getCommonPropertyState('showResult')).toBe(getCommonPropertyState('showResult'));
  });

  test('更新しても他の共通設定は変化しない', () => {
    store.set(showResultAtom, true);

    expect(store.get(bulkBridgeUsersAtom)).toEqual([{ type: 'user', code: '' }]);
  });

  test('更新時に設定オブジェクトを書き換えない', () => {
    const before = store.get(pluginConfigAtom);

    store.set(showResultAtom, true);

    expect(before.common.showResult).toBe(false);
    expect(store.get(pluginConfigAtom)).not.toBe(before);
  });
});
