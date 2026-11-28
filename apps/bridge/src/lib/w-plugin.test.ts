import { atom, createStore } from '@repo/jotai';
import { beforeEach, describe, expect, test } from 'vitest';
import { usePluginAtoms } from './w-plugin';

interface TestConfig {
  common: { showResult: boolean };
  conditions: { id: string; dstAppId: string }[];
}

const createTestConfig = (): TestConfig => ({
  common: { showResult: false },
  conditions: [
    { id: 'condition-1', dstAppId: '1' },
    { id: 'condition-2', dstAppId: '2' },
  ],
});

/** 共通設定タブを持つ設定画面のセットアップ */
const setup = (enableCommonCondition: boolean) => {
  const pluginConfigAtom = atom<TestConfig>(createTestConfig());
  const atoms = usePluginAtoms(pluginConfigAtom, { enableCommonCondition });
  return { store: createStore(), pluginConfigAtom, ...atoms };
};

describe('usePluginAtoms', () => {
  let context: ReturnType<typeof setup>;

  beforeEach(() => {
    context = setup(true);
  });

  test('共通設定タブが有効な場合、初期状態では設定が選択されていない', () => {
    expect(context.store.get(context.selectedConditionIdAtom)).toBeNull();
    expect(context.store.get(context.isConditionIdUnselectedAtom)).toBe(true);
  });

  test('共通設定タブが無効な場合、最初の設定が選択される', () => {
    const withoutCommon = setup(false);

    expect(withoutCommon.store.get(withoutCommon.selectedConditionIdAtom)).toBe('condition-1');
    expect(withoutCommon.store.get(withoutCommon.isConditionIdUnselectedAtom)).toBe(false);
  });

  test('選択中のIDに対応する設定を返す', () => {
    context.store.set(context.selectedConditionIdAtom, 'condition-2');

    expect(context.store.get(context.selectedConditionAtom)).toMatchObject({ id: 'condition-2' });
  });

  test('選択中のIDが存在しない場合は最初の設定を返す', () => {
    context.store.set(context.selectedConditionIdAtom, 'unknown');

    expect(context.store.get(context.selectedConditionAtom)).toMatchObject({ id: 'condition-1' });
  });

  test('設定が複数あるかどうかを判定する', () => {
    expect(context.store.get(context.hasMultipleConditionsAtom)).toBe(true);

    context.store.set(context.pluginConditionsAtom, [{ id: 'condition-1', dstAppId: '1' }]);
    expect(context.store.get(context.hasMultipleConditionsAtom)).toBe(false);
  });

  test('設定のプロパティを更新すると、選択中の設定だけが変更される', () => {
    context.store.set(context.selectedConditionIdAtom, 'condition-2');
    const dstAppIdAtom = context.getConditionPropertyAtom('dstAppId');

    context.store.set(dstAppIdAtom, '99');

    const conditions = context.store.get(context.pluginConditionsAtom);
    expect(conditions[0]?.dstAppId).toBe('1');
    expect(conditions[1]?.dstAppId).toBe('99');
  });

  test('設定のプロパティを更新関数で変更できる', () => {
    context.store.set(context.selectedConditionIdAtom, 'condition-1');
    const dstAppIdAtom = context.getConditionPropertyAtom('dstAppId');

    context.store.set(dstAppIdAtom, (current) => `${current}0`);

    expect(context.store.get(dstAppIdAtom)).toBe('10');
  });

  test('設定の更新で元のオブジェクトを書き換えない', () => {
    const before = context.store.get(context.pluginConditionsAtom);
    context.store.set(context.selectedConditionIdAtom, 'condition-1');
    context.store.set(context.getConditionPropertyAtom('dstAppId'), '99');

    expect(before[0]?.dstAppId).toBe('1');
    expect(context.store.get(context.pluginConditionsAtom)).not.toBe(before);
  });

  test('共通設定を更新できる', () => {
    context.store.set(context.commonConfigAtom, { showResult: true });

    expect(context.store.get(context.commonConfigAtom)).toEqual({ showResult: true });
    expect(context.store.get(context.pluginConfigAtom).common).toEqual({ showResult: true });
  });

  test('共通設定を更新関数で変更できる', () => {
    context.store.set(context.commonConfigAtom, (current) => ({
      ...current,
      showResult: !current.showResult,
    }));

    expect(context.store.get(context.commonConfigAtom).showResult).toBe(true);
  });

  test('設定の一覧を差し替えられる', () => {
    context.store.set(context.pluginConditionsAtom, [{ id: 'condition-3', dstAppId: '3' }]);

    expect(context.store.get(context.pluginConditionsAtom)).toEqual([
      { id: 'condition-3', dstAppId: '3' },
    ]);
    expect(context.store.get(context.conditionsLengthAtom)).toBe(1);
  });

  test('選択中の設定が存在しない場合、プロパティ更新は何も変更しない', () => {
    context.store.set(context.selectedConditionIdAtom, 'unknown');
    const before = context.store.get(context.pluginConditionsAtom);

    context.store.set(context.getConditionPropertyAtom('dstAppId'), '99');

    expect(context.store.get(context.pluginConditionsAtom)).toEqual(before);
  });
});
