import { createRestorePluginConfig } from '@repo/plugin';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
  type PluginCommonConfig,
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
 * テンプレート管理アプリの必須設定が揃っているか判定する。
 */
export const isTemplateAppConfigured = (
  common: Pick<PluginCommonConfig, 'templateApp'>
): boolean => {
  const { appId, nameFieldCode, dataFieldCode } = common.templateApp;
  return Boolean(appId.trim() && nameFieldCode.trim() && dataFieldCode.trim());
};

/**
 * スペースボタン条件が実行可能かどうかを判定する。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  if (!condition.id || !condition.enabled) {
    return false;
  }
  if (!condition.spaceFieldId.trim()) {
    return false;
  }
  if (!condition.showOnCreate && !condition.showOnEdit) {
    return false;
  }
  if (condition.actionMode === 'direct' && !condition.templateRecordId.trim()) {
    return false;
  }
  if (condition.targetScope === 'specific' && condition.targetFieldCodes.length === 0) {
    return false;
  }
  return true;
};
