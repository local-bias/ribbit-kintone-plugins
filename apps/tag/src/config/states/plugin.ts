import { createCustomViewSyncHook, createPluginConfigStore } from '@repo/plugin/react';
import { enqueueSnackbar } from 'notistack';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import { PLUGIN_NAME, WORD_CLOUD_ROOT_ID } from '@/lib/static';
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
  afterSave: async (ctx) => {
    let permissionDenied = false;
    const syncViews = createCustomViewSyncHook<PluginConfig>({
      getViewIds: (pluginConfig) => pluginConfig.conditions.map((c) => c.wordCloudViewId),
      viewRootId: WORD_CLOUD_ROOT_ID,
      guestSpaceId: GUEST_SPACE_ID,
      debug: process.env.NODE_ENV === 'development',
      onPermissionDenied: (error) => {
        console.error(error);
        permissionDenied = true;
      },
      onError: (error) => {
        console.error(error);
      },
    });
    await syncViews(ctx);
    if (permissionDenied) {
      enqueueSnackbar(
        '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。',
        {
          variant: 'warning',
          action: ctx.actionComponent,
        }
      );
      return { skipSuccessNotification: true };
    }
    return undefined;
  },
});
