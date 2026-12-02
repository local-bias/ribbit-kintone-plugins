import { atom, createStore } from 'jotai';
import { RESET } from 'jotai/utils';
import { describe, expect, it } from 'vitest';
import { usePluginAtoms } from './plugin';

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
    store.set(apiKeyAtom, 'updated-key');
    expect(store.get(configAtom).common.apiKey).toBe('updated-key');

    // 未選択状態 (null) で selectedConditionAtom へ書き込んでも先頭条件を誤破壊しない
    store.set(selectedConditionAtom, { id: 'c1', name: '破壊試行', enabled: false });
    expect(store.get(configAtom).conditions[0]?.name).toBe('条件1');
  });
});
