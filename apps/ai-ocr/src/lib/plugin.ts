import { createRestorePluginConfig } from '@repo/plugin';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import { isKintoneModel, KINTONE_AI_VISION_SUPPORTED } from '@/lib/ai/kintone-settings';
import {
  type AnyPluginConfig,
  createCommonConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
  type PluginCommonConfig,
  type PluginCondition,
  type PluginConfig,
} from '@/schema/plugin-config';
import { PLUGIN_ID } from './global';

export { createCommonConfig, createConfig, getNewCondition, migrateConfig };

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
 * 共通の AI 設定が実行可能な状態になっているか判定する。
 */
export const isAiConfigured = (common: PluginCommonConfig): boolean => {
  if (common.providerType === 'kintone') {
    return KINTONE_AI_VISION_SUPPORTED && isKintoneModel(common.kintoneModel);
  }
  const result = buildProxyEndpoint(common);
  return result.ok && common.registeredProxyEndpoint === result.endpoint.url;
};

/**
 * プラグイン条件が実行可能な状態になっているか判定する。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  if (!condition.id) return false;
  if (!condition.enableOnCreateEdit && !condition.enableOnDetail) return false;
  if (condition.executionMode === 'auto') {
    return true;
  }
  const hasField = condition.specifiedFields.some((item) => item.fieldCode.trim() !== '');
  const hasSubtable = condition.specifiedSubtables.some(
    (table) =>
      table.tableCode.trim() !== '' && table.columns.some((col) => col.fieldCode.trim() !== '')
  );
  return hasField || hasSubtable;
};

export const resolveConditionLabel = (condition: PluginCondition, fallback: string): string =>
  condition.buttonLabel.trim() || condition.memo.trim() || fallback;
