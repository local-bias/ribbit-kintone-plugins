import { getAppId } from '@konomi-app/kintone-utilities';
import { createRestorePluginConfig } from '@repo/plugin';
import {
  type AnyPluginConfig,
  createConfig as createBaseConfig,
  getNewCondition as getBaseNewCondition,
  migrateConfig,
  type PluginCondition,
  type PluginConfig,
  type Transition,
} from '@/schema/plugin-config';
import { GUEST_SPACE_ID, PLUGIN_ID } from './global';
import { t } from './i18n';
import { resolveTransitionUrl } from './transition';

export { migrateConfig };

export const getNewCondition = (): PluginCondition =>
  getBaseNewCondition({
    transitionLabel: t('config.condition.transitions.label.init'),
    dialogTitle: t('config.condition.dialogTitle.init'),
    dialogDescription: t('config.condition.dialogDescription.init'),
  });

export const createConfig = (): PluginConfig => ({
  ...createBaseConfig(),
  conditions: [getNewCondition()],
});

/**
 * プラグイン設定を復元する。
 * エラーが発生した場合はエラー情報と共にデフォルト設定を返す。
 */
export const restorePluginConfig = createRestorePluginConfig<AnyPluginConfig, PluginConfig>({
  pluginId: PLUGIN_ID,
  createConfig,
  migrateConfig,
});

/**
 * プラグイン条件が有効かどうかを判定する。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  return condition.trigger.length > 0 && condition.transitions.length > 0;
};

export const getTransitionUrl = (transition: Transition | undefined): string | null => {
  return resolveTransitionUrl(transition, {
    appId: getAppId(),
    guestSpaceId: GUEST_SPACE_ID,
  });
};
