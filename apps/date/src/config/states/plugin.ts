import { createPluginConfigStore } from '@repo/plugin/react';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import { currentAppFormFieldsAtom, syncConditionsSubtableCode } from './form-fields';

export const {
  pluginConfigAtom,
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
} = createPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  beforeSave: async ({ get, set, pluginConfig }) => {
    try {
      const fields = await get(currentAppFormFieldsAtom);
      const syncedConditions = syncConditionsSubtableCode(pluginConfig.conditions, fields);
      if (syncedConditions !== pluginConfig.conditions) {
        set(pluginConfigAtom, {
          ...pluginConfig,
          conditions: syncedConditions,
        });
      }
    } catch {
      // フォーム定義の取得に失敗した場合は既存の設定値を維持して保存を継続する
    }
  },
});

export const targetFieldCodeAtom = getConditionPropertyAtom('targetFieldCode');
export const targetSubtableCodeAtom = getConditionPropertyAtom('targetSubtableCode');
export const basisTypeAtom = getConditionPropertyAtom('basisType');
export const basisFieldCodeAtom = getConditionPropertyAtom('basisFieldCode');
export const adjustmentsAtom = getConditionPropertyAtom('adjustments');
export const isTargetFieldDisabledAtom = getConditionPropertyAtom('isTargetFieldDisabled');
export const isBulkUpdateButtonVisibleAtom = getConditionPropertyAtom('isBulkUpdateButtonVisible');
