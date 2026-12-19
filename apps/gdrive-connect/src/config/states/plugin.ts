import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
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
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
});

export const targetSpaceIdAtom = getConditionPropertyAtom('targetSpaceId');
export const parentFolderIdAtom = getConditionPropertyAtom('parentFolderId');
export const folderIdFieldCodeAtom = getConditionPropertyAtom('folderIdFieldCode');
export const folderNameFieldCodesAtom = getConditionPropertyAtom('folderNameFieldCodes');
export const folderCreationTriggerAtom = getConditionPropertyAtom('folderCreationTrigger');
