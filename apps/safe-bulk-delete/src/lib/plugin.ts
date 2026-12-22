import { createRestorePluginConfig } from '@repo/plugin';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
  type PluginCondition,
  type PluginConfig,
} from '@/schema/plugin-config';
import { PLUGIN_ID } from './global';

export { createConfig, getNewCondition, migrateConfig };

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
  return Boolean(condition.id);
};

/**
 * 表示中の一覧でこの条件のボタンを出すかどうかを判定する。
 */
export const isConditionShownInView = (
  condition: Pick<PluginCondition, 'targetViewsEnabled' | 'targetViews'>,
  viewId: string | number | null | undefined
): boolean => {
  if (!condition.targetViewsEnabled) {
    return true;
  }
  if (viewId === null || viewId === undefined) {
    return false;
  }
  return condition.targetViews.includes(String(viewId));
};
