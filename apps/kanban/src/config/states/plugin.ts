import { createDesignSystemNotifier, rbToast } from '@repo/design-system';
import { createCustomViewSyncHook, createPluginConfigStoreBase } from '@repo/plugin/store';
import { PLUGIN_NAME } from '@/lib/constants';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig, VIEW_ROOT_ID } from '@/lib/plugin';
import {
  AnyPluginConfigSchema,
  LatestPluginConditionSchema,
  type PluginConfig,
} from '@/schema/plugin-config';

const migrateImportedConfig = (parsed: unknown): PluginConfig => {
  const validated = AnyPluginConfigSchema.safeParse(parsed);
  if (!validated.success) {
    throw validated.error;
  }
  const migrated = migrateConfig(validated.data);
  for (const condition of migrated.conditions) {
    const check = LatestPluginConditionSchema.safeParse(condition);
    if (!check.success) {
      throw check.error;
    }
  }
  return migrated;
};

const notifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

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
} = createPluginConfigStoreBase<PluginConfig, unknown>({
  restorePluginConfig,
  createConfig,
  migrateConfig: migrateImportedConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  initialSelection: 'first',
  notifier,
  beforeSave: createCustomViewSyncHook<PluginConfig>({
    getViewIds: (pluginConfig) => pluginConfig.conditions.map((c) => c.viewId),
    viewRootId: VIEW_ROOT_ID,
    guestSpaceId: GUEST_SPACE_ID,
    onPermissionDenied: () => {
      rbToast.warning(t('config.permissionDeniedViewSync'));
    },
    onError: (error) => {
      console.error('[kanban] ビューの更新に失敗しました:', error);
    },
  }),
});
