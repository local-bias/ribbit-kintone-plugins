import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';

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
} = createDesignSystemPluginConfigStore<Plugin.Config, Plugin.AnyConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
});

export const targetFieldAtom = getConditionPropertyAtom('targetField');
export const handleTargetFieldChangeAtom = atom(null, (_, set, newValue: string) => {
  set(targetFieldAtom, newValue);
});
export const targetFieldState = getConditionPropertyAtom('targetField');
export const concatenationItemsState = getConditionPropertyAtom('concatenationItems');
