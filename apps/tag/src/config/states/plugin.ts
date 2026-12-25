import {
  createDesignSystemCustomViewSyncHook,
  createDesignSystemPluginConfigStore,
} from '@repo/plugin/design-system';
import { PLUGIN_NAME, WORD_CLOUD_ROOT_ID } from '@/lib/constants';
import { GUEST_SPACE_ID } from '@/lib/global';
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
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  afterSave: createDesignSystemCustomViewSyncHook<PluginConfig>({
    getViewIds: (pluginConfig) => pluginConfig.conditions.map((c) => c.wordCloudViewId),
    viewRootId: WORD_CLOUD_ROOT_ID,
    guestSpaceId: GUEST_SPACE_ID,
    debug: process.env.NODE_ENV === 'development',
    returnLabel: t('common.config.button.return'),
    onPermissionDenied: (error) => {
      console.error(error);
    },
    onError: (error) => {
      console.error(error);
    },
  }),
});
