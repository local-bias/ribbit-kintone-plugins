import { createRestorePluginConfig } from '@repo/plugin';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
  type PluginCondition,
  type PluginConfig,
  parseImportedPluginConfig,
  parsePluginConfig,
} from '@/schema/plugin-config';
import { PLUGIN_ID } from './global';
import { isValidProfileKey, normalizeUrlPrefix } from './url-matcher';

export {
  createConfig,
  getNewCondition,
  migrateConfig,
  parseImportedPluginConfig,
  parsePluginConfig,
};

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
 * プラグイン条件が有効なプロファイル構成を満たしているかを判定する。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  if (!condition.id || !isValidProfileKey(condition.profileKey)) {
    return false;
  }
  if (condition.methods.length === 0) {
    return false;
  }
  try {
    normalizeUrlPrefix(condition.urlPrefix);
    return true;
  } catch {
    return false;
  }
};
