import { produce } from 'immer';
import { atom, type SetStateAction } from 'jotai';
import { atomWithDefault } from 'jotai/utils';
import { smartViewEdition } from '#edition';
import { restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition, PluginConfig } from '@/schema/plugin-config';
import type { ViewFieldProperty } from './app-fields';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const pluginConfigAtom = atom<PluginConfig>(initialConfig);

/**
 * プラグイン設定の読み込み時に発生したエラーを保持するatom
 * エラーがない場合はnull
 */
export const configErrorAtom = atom<Error | null>(configError ?? null);

export const pluginConditionsAtom = atom(
  (get) => get(pluginConfigAtom).conditions,
  (_, set, newValue: SetStateAction<PluginCondition[]>) => {
    set(pluginConfigAtom, (current) =>
      produce(current, (draft) => {
        draft.conditions = typeof newValue === 'function' ? newValue(draft.conditions) : newValue;
      })
    );
  }
);

export const loadingCountAtom = atom<number>(0);
export const loadingAtom = atom<boolean>((get) => get(loadingCountAtom) > 0);

export const tabIndexAtom = atom<number>(0);

export const selectedConditionIdAtom = atomWithDefault<string>((get) => {
  const config = get(pluginConfigAtom);
  const [firstCondition] = config.conditions;
  return firstCondition?.id ?? '';
});

export const selectedConditionAtom = atom(
  (get) => {
    const conditions = get(pluginConditionsAtom);
    const selectedConditionId = get(selectedConditionIdAtom);
    return conditions.find((condition) => condition.id === selectedConditionId) ?? conditions[0]!;
  },
  (get, set, newValue: SetStateAction<PluginCondition>) => {
    const selectedConditionId = get(selectedConditionIdAtom);
    const conditions = get(pluginConditionsAtom);
    const index = conditions.findIndex((condition) => condition.id === selectedConditionId);
    if (index === -1) {
      return;
    }
    set(pluginConfigAtom, (current) =>
      produce(current, (draft) => {
        const draftCondition = draft.conditions[index];
        if (!draftCondition) {
          return;
        }
        draft.conditions[index] =
          typeof newValue === 'function' ? newValue(draftCondition) : newValue;
      })
    );
  }
);

export const conditionLengthAtom = atom<number>((get) => get(pluginConditionsAtom).length);

export const getConditionPropertyAtom = <T extends keyof PluginCondition>(property: T) =>
  atom(
    (get) => {
      return get(selectedConditionAtom)[property];
    },
    (_, set, newValue: SetStateAction<PluginCondition[T]>) => {
      set(selectedConditionAtom, (condition) =>
        produce(condition, (draft) => {
          draft[property] = typeof newValue === 'function' ? newValue(draft[property]) : newValue;
        })
      );
    }
  );

export const viewIdAtom = getConditionPropertyAtom('viewId');
export const viewFieldsAtom = getConditionPropertyAtom('viewFields');
export const handleViewFieldChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: ViewFieldProperty | null) => {
    set(viewFieldsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        if (value === null) {
          draftItem.fieldCode = '';
          draftItem.joinConditionId = null;
        } else {
          draftItem.fieldCode = value.code;
          draftItem.joinConditionId = value.joinConditionId;
        }
      })
    );
  }
);
export const handleViewFieldWidthChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    const parsedWidth = Number(value);
    // 列幅に負の値やInfinity等が指定されると一覧のグリッド表示が崩れるため、0未満は許可しない
    const width = Number.isFinite(parsedWidth) ? Math.max(parsedWidth, 0) : 0;
    set(viewFieldsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.width = width;
      })
    );
  }
);

export const paginationChunkAtom = getConditionPropertyAtom('paginationChunk');
export const extractedInputsAtom = getConditionPropertyAtom('extractedInputs');
export const joinConditionsAtom = getConditionPropertyAtom('joinConditions');
export const formatRulesAtom = getConditionPropertyAtom('formatRules');
export const handleJoinConditionSrcKeyFieldCodeChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.srcKeyFieldCode = value;
      })
    );
  }
);
export const handleJoinConditionDstKeyFieldCodeChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.dstKeyFieldCode = value;
      })
    );
  }
);
export const handleJoinConditionMultipleRowsChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: boolean) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.isMultipleRowsEnabled = value;
      })
    );
  }
);

export const validJoinConditionsAtom = atom((get) => {
  if (!smartViewEdition.features.join) {
    return [];
  }
  const joinConditions = get(joinConditionsAtom);
  return joinConditions.filter(
    (condition) => condition.dstAppId && condition.srcKeyFieldCode && condition.dstKeyFieldCode
  );
});

export const selectedViewFieldDetailSettingIndexAtom = atom<number | null>(null);

export const FORM_CATEGORY_IDS = [
  'basic',
  'appearance',
  'operations',
  'search',
  'advanced',
] as const;
export type FormCategoryId = (typeof FORM_CATEGORY_IDS)[number];
export const activeFormCategoryAtom = atom<FormCategoryId>('basic');
