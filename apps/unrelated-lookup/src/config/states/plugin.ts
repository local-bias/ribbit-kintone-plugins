import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { produce } from 'immer';
import { atom } from 'jotai';
import { nanoid } from 'nanoid';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import { kintoneAppsAtom, kintoneSpacesAtom } from './kintone';

export const {
  pluginConfigAtom,
  configErrorAtom,
  handlePluginConfigResetAtom,
  handlePluginConditionDeleteAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  saveWithReturnAction: true,
});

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
