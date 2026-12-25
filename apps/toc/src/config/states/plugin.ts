import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { atomFamily } from 'jotai-family';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createCondition, createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import {
  AnyPluginConfigSchema,
  type HeadingTargetType,
  type PluginCondition,
  type PluginConfig,
} from '@/schema/plugin-config';

export const {
  pluginConfigAtom: storageAtom,
  handlePluginConfigResetAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom: conditionsAtom,
  conditionsLengthAtom,
  commonConfigAtom: commonAtom,
  getCommonPropertyAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, unknown>({
  restorePluginConfig,
  createConfig,
  migrateConfig: (raw) => migrateConfig(AnyPluginConfigSchema.parse(raw)),
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
});

export const typeAtom = getCommonPropertyAtom('type');
export const tocTitleAtom = getCommonPropertyAtom('tocTitle');
export const maxWidthAtom = getCommonPropertyAtom('maxWidth');
export const modeAtom = getCommonPropertyAtom('mode');
export const autoTargetsAtom = getCommonPropertyAtom('autoTargets');
export const autoDefaultColorAtom = getCommonPropertyAtom('autoDefaultColor');
export const autoOpenGroupAtom = getCommonPropertyAtom('autoOpenGroup');
export const hideHiddenTargetsAtom = getCommonPropertyAtom('hideHiddenTargets');

const areStringArraysEqual = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** 各行のID配列のみを購読する派生atom（行内の値変更では再レンダリングしない） */
export const conditionIdsAtom = selectAtom(
  conditionsAtom,
  (conditions) => conditions.map((c) => c.id),
  areStringArraysEqual
);

export const addConditionAtAtom = atom(null, (get, set, rowIndex: number) => {
  const current = get(conditionsAtom);
  const prevType = current[rowIndex]?.targetType ?? 'group';
  const updated = [...current];
  updated.splice(rowIndex + 1, 0, createCondition(prevType));
  set(conditionsAtom, updated);
});

export const initFirstConditionAtom = atom(null, (_get, set) => {
  set(conditionsAtom, [createCondition('group')]);
});

export const removeConditionAtAtom = atom(null, (get, set, rowIndex: number) => {
  const current = get(conditionsAtom);
  const updated = [...current];
  updated.splice(rowIndex, 1);
  set(conditionsAtom, updated);
});

export const moveConditionAtAtom = atom(
  null,
  (get, set, params: { rowIndex: number; direction: -1 | 1 }) => {
    const { rowIndex, direction } = params;
    const current = get(conditionsAtom);
    const nextIndex = rowIndex + direction;
    if (nextIndex < 0 || nextIndex >= current.length) {
      return;
    }
    const updated = [...current];
    const [moved] = updated.splice(rowIndex, 1);
    if (!moved) return;
    updated.splice(nextIndex, 0, moved);
    set(conditionsAtom, updated);
  }
);

export const conditionRowAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionsAtom)[index],
    (get, set, newValue: PluginCondition) => {
      const current = get(conditionsAtom);
      const updated = [...current];
      updated[index] = newValue;
      set(conditionsAtom, updated);
    }
  )
);

export const getConditionTargetTypeAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionRowAtom(index))?.targetType ?? 'space',
    (get, set, newValue: HeadingTargetType) => {
      const current = get(conditionRowAtom(index));
      if (!current || current.targetType === newValue) return;
      set(conditionRowAtom(index), {
        ...current,
        targetType: newValue,
        targetKey: '',
        renderHeading: newValue === 'space',
      });
    }
  )
);

export const getConditionTargetKeyAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionRowAtom(index))?.targetKey ?? '',
    (get, set, newValue: string) => {
      const current = get(conditionRowAtom(index));
      if (!current) return;
      set(conditionRowAtom(index), { ...current, targetKey: newValue });
    }
  )
);

export const getConditionLabelAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionRowAtom(index))?.label ?? '',
    (get, set, newValue: string) => {
      const current = get(conditionRowAtom(index));
      if (!current) return;
      set(conditionRowAtom(index), { ...current, label: newValue });
    }
  )
);

export const getConditionColorAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionRowAtom(index))?.color ?? '',
    (get, set, newValue: string) => {
      const current = get(conditionRowAtom(index));
      if (!current) return;
      set(conditionRowAtom(index), { ...current, color: newValue });
    }
  )
);

export const getConditionRenderHeadingAtom = atomFamily((index: number) =>
  atom(
    (get) => get(conditionRowAtom(index))?.renderHeading ?? false,
    (get, set, newValue: boolean) => {
      const current = get(conditionRowAtom(index));
      if (!current) return;
      set(conditionRowAtom(index), { ...current, renderHeading: newValue });
    }
  )
);
