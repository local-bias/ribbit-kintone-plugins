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
 * テンプレート管理アプリ接続設定が必須項目を満たしているか判定する。
 */
export const isTemplateAppConfigured = (
  common: Pick<PluginCommonConfig, 'templateApp'>
): boolean => {
  const { appId, nameFieldCode, schemaFieldCode } = common.templateApp;
  return appId.trim() !== '' && nameFieldCode.trim() !== '' && schemaFieldCode.trim() !== '';
};

/**
 * プラグイン条件が有効かつ出力可能か判定する。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  return (
    condition.enabled &&
    condition.id.trim() !== '' &&
    condition.name.trim() !== '' &&
    condition.templateRecordId.trim() !== ''
  );
};
