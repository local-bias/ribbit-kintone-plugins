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
 * 入力なら入力先が1つ以上、検索なら一致を調べるフィールドが決まっていること。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  if (!condition.id) {
    return false;
  }
  if (condition.mode === 'search') {
    return condition.searchFieldCode.trim() !== '';
  }
  return condition.targets.some((target) => target.fieldCode.trim() !== '');
};
