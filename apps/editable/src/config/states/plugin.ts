import { createPluginConfigStore } from '@repo/plugin/react';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

export const {
  pluginConfigAtom,
  handlePluginConfigResetAtom,
  handlePluginConditionDeleteAtom,
  updatePluginConfig: handlePluginConfigUpdateAtom,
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

export const isConditionDeleteButtonShownAtom = atom((get) => {
  const length = get(conditionsLengthAtom);
  return length > 1;
});

export const targetFieldAtom = getConditionPropertyAtom('targetField');
export const handleTargetFieldChangeAtom = atom(null, (_, set, newValue: string) => {
  set(targetFieldAtom, newValue);
});

export const rulesAtom = getConditionPropertyAtom('rules');
