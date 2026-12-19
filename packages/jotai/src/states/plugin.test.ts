import { atom, createStore } from 'jotai';
import { RESET } from 'jotai/utils';
import { describe, expect, it } from 'vitest';
import { createDesktopPluginConfigAtoms, usePluginAtoms } from './plugin';

type Condition = { id: string; name: string; enabled: boolean };
type ConfigWithCommon = {
  common: { apiKey: string };
  conditions: Condition[];
};

describe('usePluginAtoms', () => {
  it('enableCommonCondition: false では先頭条件を既定選択し、条件プロパティを双方向更新できる', () => {
    const store = createStore();
    const configAtom = atom<{ conditions: Condition[] }>({
      conditions: [
        { id: 'c1', name: '条件1', enabled: true },
        { id: 'c2', name: '条件2', enabled: false },
      ],
    });
    const {
      hasMultipleConditionsAtom,
      conditionsLengthAtom,
      selectedConditionIdAtom,
      isConditionIdUnselectedAtom,
      selectedConditionAtom,
      getConditionPropertyAtom,
    } = usePluginAtoms(configAtom);

    expect(store.get(hasMultipleConditionsAtom)).toBe(true);
    expect(store.get(conditionsLengthAtom)).toBe(2);
    expect(store.get(selectedConditionIdAtom)).toBe('c1');
    expect(store.get(isConditionIdUnselectedAtom)).toBe(false);
    expect(store.get(selectedConditionAtom).name).toBe('条件1');

    const nameAtom = getConditionPropertyAtom('name');
    expect(getConditionPropertyAtom('name')).toBe(nameAtom);
    store.set(nameAtom, '更新済み1');
    expect(store.get(configAtom).conditions[0]?.name).toBe('更新済み1');

    store.set(selectedConditionIdAtom, 'c2');
    expect(store.get(nameAtom)).toBe('条件2');
    store.set(nameAtom, '更新済み2');
    expect(store.get(configAtom).conditions[1]?.name).toBe('更新済み2');

    store.set(selectedConditionIdAtom, RESET);
    expect(store.get(selectedConditionIdAtom)).toBe('c1');
  });

  it('enableCommonCondition: true では既定選択が null（共通設定）で common プロパティを操作できる', () => {
    const store = createStore();
    const configAtom = atom<ConfigWithCommon>({
      common: { apiKey: 'initial' },
      conditions: [{ id: 'c1', name: '条件1', enabled: true }],
    });
    const {
      selectedConditionIdAtom,
      isConditionIdUnselectedAtom,
      selectedConditionAtom,
      commonConfigAtom,
      getCommonPropertyAtom,
    } = usePluginAtoms(configAtom, { enableCommonCondition: true });

    expect(store.get(selectedConditionIdAtom)).toBeNull();
    expect(store.get(isConditionIdUnselectedAtom)).toBe(true);
    expect(store.get(commonConfigAtom)).toEqual({ apiKey: 'initial' });

    const apiKeyAtom = getCommonPropertyAtom('apiKey');
    expect(getCommonPropertyAtom('apiKey')).toBe(apiKeyAtom);
    store.set(apiKeyAtom, 'updated-key');
    expect(store.get(configAtom).common.apiKey).toBe('updated-key');

    // 未選択状態 (null) で selectedConditionAtom へ書き込んでも先頭条件を誤破壊しない
    store.set(selectedConditionAtom, { id: 'c1', name: '破壊試行', enabled: false });
    expect(store.get(configAtom).conditions[0]?.name).toBe('条件1');
  });

  it("enableCommonCondition: true でも initialSelection: 'first' なら先頭条件を既定選択する", () => {
    const store = createStore();
    const configAtom = atom<ConfigWithCommon>({
      common: { apiKey: 'initial' },
      conditions: [
        { id: 'c1', name: '条件1', enabled: true },
        { id: 'c2', name: '条件2', enabled: false },
      ],
    });
    const { selectedConditionIdAtom, isConditionIdUnselectedAtom, commonConfigAtom } =
      usePluginAtoms(configAtom, { enableCommonCondition: true, initialSelection: 'first' });

    expect(store.get(selectedConditionIdAtom)).toBe('c1');
    expect(store.get(isConditionIdUnselectedAtom)).toBe(false);
    expect(store.get(commonConfigAtom)).toEqual({ apiKey: 'initial' });

    store.set(selectedConditionIdAtom, null);
    expect(store.get(isConditionIdUnselectedAtom)).toBe(true);
    store.set(selectedConditionIdAtom, RESET);
    expect(store.get(selectedConditionIdAtom)).toBe('c1');
  });
});

describe('createDesktopPluginConfigAtoms', () => {
  it('設定を直接返す restorePluginConfig から条件・有効条件 atom を生成する', () => {
    const store = createStore();
    const { pluginConfigAtom, configErrorAtom, pluginConditionsAtom, validPluginConditionsAtom } =
      createDesktopPluginConfigAtoms({
        restorePluginConfig: () => ({
          conditions: [
            { id: 'c1', name: '有効', enabled: true },
            { id: 'c2', name: '無効', enabled: false },
          ],
        }),
        isConditionMet: (c) => c.enabled,
      });

    expect(store.get(configErrorAtom)).toBeNull();
    expect(store.get(pluginConditionsAtom)).toHaveLength(2);
    expect(store.get(validPluginConditionsAtom)).toEqual([
      { id: 'c1', name: '有効', enabled: true },
    ]);

    store.set(pluginConfigAtom, {
      conditions: [{ id: 'c3', name: '追加', enabled: true }],
    });
    expect(store.get(validPluginConditionsAtom)).toEqual([
      { id: 'c3', name: '追加', enabled: true },
    ]);
  });

  it('{ config, error } 形式の restorePluginConfig と normalizeConfig に対応する', () => {
    const store = createStore();
    const restoreError = new Error('復元エラー');
    const { pluginConfigAtom, configErrorAtom, validPluginConditionsAtom } =
      createDesktopPluginConfigAtoms({
        restorePluginConfig: () => ({
          config: {
            conditions: [{ id: 'c1', name: 'raw', enabled: false }],
          },
          error: restoreError,
        }),
        normalizeConfig: (config) => ({
          conditions: config.conditions.map((c) => ({ ...c, name: 'normalized', enabled: true })),
        }),
        isConditionMet: (c) => c.enabled,
      });

    expect(store.get(configErrorAtom)).toBe(restoreError);
    expect(store.get(pluginConfigAtom).conditions[0]?.name).toBe('normalized');
    expect(store.get(validPluginConditionsAtom)).toHaveLength(1);
  });
});
