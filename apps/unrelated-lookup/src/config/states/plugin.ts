import { atom } from '@repo/jotai';
import { atomWithDefault } from '@repo/jotai/utils';
import { produce } from 'immer';
import { nanoid } from 'nanoid';
import type { SetStateAction } from 'react';
import { restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition, PluginConfig } from '@/schema/plugin-config';
import { kintoneAppsAtom, kintoneSpacesAtom } from './kintone';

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

export const dstFieldAtom = getConditionPropertyAtom('dstField');
export const srcAppIdAtom = getConditionPropertyAtom('srcAppId');

export const handleSrcAppChangeAtom = atom(null, async (get, set, value: string) => {
  set(srcAppIdAtom, value);

  const allApps = await get(kintoneAppsAtom);
  const srcApp = allApps.find((app) => app.appId === value);
  if (!srcApp) {
    return;
  }

  get(kintoneSpacesAtom).then((spaces) => {
    const srcSpace = spaces.find((space) => space.id === srcApp.spaceId);
    if (!srcSpace) {
      return;
    }
    set(srcSpaceIdAtom, srcSpace.id ?? null);
    set(isSrcAppGuestSpaceAtom, srcSpace.isGuest);
  });
});

export const srcSpaceIdAtom = getConditionPropertyAtom('srcSpaceId');
export const isSrcAppGuestSpaceAtom = getConditionPropertyAtom('isSrcAppGuestSpace');
export const srcFieldAtom = getConditionPropertyAtom('srcField');

export const handleSrcFieldChangeAtom = atom(null, (_, set, value: string) => {
  set(selectedConditionAtom, (prev) =>
    produce(prev, (draft) => {
      draft.srcField = value;
      const lookupField = draft.displayFields.find((field) => field.isLookupField);
      if (!lookupField) {
        draft.displayFields.unshift({ id: nanoid(), fieldCode: value, isLookupField: true });
        return;
      }
      lookupField.fieldCode = value;
    })
  );
});

export const copiesAtom = getConditionPropertyAtom('copies');
export const displayFieldsAtom = getConditionPropertyAtom('displayFields');
export const queryAtom = getConditionPropertyAtom('filterQuery');
export const enablesCacheAtom = getConditionPropertyAtom('enablesCache');
export const enablesPersistentCacheAtom = getConditionPropertyAtom('enablesPersistentCache');
export const autoLookupAtom = getConditionPropertyAtom('autoLookup');
export const enablesValidationAtom = getConditionPropertyAtom('enablesValidation');
export const saveAndLookupAtom = getConditionPropertyAtom('saveAndLookup');
export const isCaseSensitiveAtom = getConditionPropertyAtom('isCaseSensitive');
export const isKatakanaSensitiveAtom = getConditionPropertyAtom('isKatakanaSensitive');
export const isHankakuKatakanaSensitiveAtom = getConditionPropertyAtom(
  'isHankakuKatakanaSensitive'
);
export const isZenkakuEisujiSensitiveAtom = getConditionPropertyAtom('isZenkakuEisujiSensitive');
export const conditionTypeAtom = getConditionPropertyAtom('type');
export const dstSubtableFieldCodeAtom = getConditionPropertyAtom('dstSubtableFieldCode');
export const dstInsubtableFieldCodeAtom = getConditionPropertyAtom('dstInsubtableFieldCode');
export const insubtableCopiesAtom = getConditionPropertyAtom('insubtableCopies');
export const isFailSoftEnabledAtom = getConditionPropertyAtom('isFailSoftEnabled');
export const sortCriteriaAtom = getConditionPropertyAtom('sortCriteria');
export const isLookupToggleEnabledAtom = getConditionPropertyAtom('isLookupToggleEnabled');
export const lookupToggleRulesAtom = getConditionPropertyAtom('lookupToggleRules');
export const paginationChunkAtom = getConditionPropertyAtom('paginationChunk');
