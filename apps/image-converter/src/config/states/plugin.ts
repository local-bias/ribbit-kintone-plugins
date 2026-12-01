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
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  commonConfigAtom,
  isConditionIdUnselectedAtom,
  getCommonPropertyAtom,
} = createPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
});

export const commonSettingsShownAtom = atom((get) => get(selectedConditionIdAtom) === null);

export const isConditionDeleteButtonShownAtom = atom((get) => {
  const conditions = get(pluginConditionsAtom);
  return conditions.length > 1;
});

export const dropzoneDescriptionAtom = getConditionPropertyAtom('dropzoneDescription');
export const disableVanillaFileFieldAtom = getConditionPropertyAtom('disableVanillaFileField');
