import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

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
  commonConfigAtom,
  isConditionIdUnselectedAtom,
  getCommonPropertyAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  saveWithReturnAction: true,
});

export const getCommonPropertyState = getCommonPropertyAtom;

export const isBulkBridgeEnabledAtom = getCommonPropertyState('isBulkBridgeEnabled');
export const isBulkBridgeUserControlEnabledAtom = getCommonPropertyState(
  'isBulkBridgeUserControlEnabled'
);
export const bulkBridgeUsersAtom = getCommonPropertyState('bulkBridgeUsers');

export const dstAppIdAtom = getConditionPropertyAtom('dstAppId');
export const dstSpaceIdAtom = getConditionPropertyAtom('dstSpaceId');
export const isDstAppGuestSpaceAtom = getConditionPropertyAtom('isDstAppGuestSpace');
export const srcKeyFieldCodeAtom = getConditionPropertyAtom('srcKeyFieldCode');
export const dstKeyFieldCodeAtom = getConditionPropertyAtom('dstKeyFieldCode');
export const bindingsAtom = getConditionPropertyAtom('bindings');
export const srcQueryAtom = getConditionPropertyAtom('srcQuery');
export const dstQueryAtom = getConditionPropertyAtom('dstQuery');
export const createIfNotExistsAtom = getConditionPropertyAtom('createIfNotExists');
export const srcConditionsAtom = getConditionPropertyAtom('srcConditions');
export const triggerEventsAtom = getConditionPropertyAtom('triggerEvents');
export const processActionsAtom = getConditionPropertyAtom('processActions');
export const processStatusesAtom = getConditionPropertyAtom('processStatuses');
export const deleteRelatedRecordsAtom = getConditionPropertyAtom('deleteRelatedRecords');
