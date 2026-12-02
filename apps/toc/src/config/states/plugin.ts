import { atom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { atomFamily } from 'jotai-family';
import { createCondition, restorePluginConfig } from '@/lib/plugin';
import type {
  GenerationMode,
  HeadingTargetType,
  PluginCondition,
  PluginConfig,
} from '@/schema/plugin-config';

export const storageAtom = atom<PluginConfig>(restorePluginConfig());

export const loadingAtom = atom<boolean>(false);

export const commonAtom = atom(
  (get) => get(storageAtom).common,
  (get, set, newValue: PluginConfig['common']) => {
    const current = get(storageAtom);
    set(storageAtom, { ...current, common: newValue });
  }
);

export const typeAtom = atom(
  (get) => get(commonAtom).type,
  (get, set, newValue: PluginConfig['common']['type']) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, type: newValue });
  }
);

export const tocTitleAtom = atom(
  (get) => get(commonAtom).tocTitle,
  (get, set, newValue: string) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, tocTitle: newValue });
  }
);

export const maxWidthAtom = atom(
  (get) => get(commonAtom).maxWidth,
  (get, set, newValue: number | null) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, maxWidth: newValue });
  }
);

export const modeAtom = atom(
  (get) => get(commonAtom).mode,
  (get, set, newValue: GenerationMode) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, mode: newValue });
  }
);

export const autoTargetsAtom = atom(
  (get) => get(commonAtom).autoTargets,
  (get, set, newValue: PluginConfig['common']['autoTargets']) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, autoTargets: newValue });
  }
);

export const autoDefaultColorAtom = atom(
  (get) => get(commonAtom).autoDefaultColor,
  (get, set, newValue: string) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, autoDefaultColor: newValue });
  }
);

export const autoOpenGroupAtom = atom(
  (get) => get(commonAtom).autoOpenGroup,
  (get, set, newValue: boolean) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, autoOpenGroup: newValue });
  }
);

export const hideHiddenTargetsAtom = atom(
  (get) => get(commonAtom).hideHiddenTargets,
  (get, set, newValue: boolean) => {
    const current = get(commonAtom);
    set(commonAtom, { ...current, hideHiddenTargets: newValue });
  }
);

export const conditionsAtom = atom(
  (get) => get(storageAtom).conditions,
  (get, set, newValue: PluginCondition[]) => {
    const current = get(storageAtom);
    set(storageAtom, { ...current, conditions: newValue });
  }
);

export const conditionsLengthAtom = atom((get) => get(conditionsAtom).length);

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
