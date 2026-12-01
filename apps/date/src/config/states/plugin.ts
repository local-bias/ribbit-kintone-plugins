import { createPluginConfigStore } from '@repo/plugin/react';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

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
});

export const targetFieldCodeAtom = getConditionPropertyAtom('targetFieldCode');
export const basisTypeAtom = getConditionPropertyAtom('basisType');
export const basisFieldCodeAtom = getConditionPropertyAtom('basisFieldCode');
export const adjustmentsAtom = getConditionPropertyAtom('adjustments');
export const isTargetFieldDisabledAtom = getConditionPropertyAtom('isTargetFieldDisabled');
export const isBulkUpdateButtonVisibleAtom = getConditionPropertyAtom('isBulkUpdateButtonVisible');
