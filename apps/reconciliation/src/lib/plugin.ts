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

/** カスタムビュー内に自動配置するマウント先要素ID */
export const VIEW_ROOT_ID = 'ribbit-reconciliation-root';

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
 * 有効な照合キーマッピングだけを抽出する。
 */
export const getValidKeyMappings = (condition: PluginCondition) =>
  condition.keyMappings.filter((m) => Boolean(m.sourceFieldCode && m.targetFieldCode));

/**
 * 有効な比較フィールド設定だけを抽出する。
 */
export const getValidCompareFields = (condition: PluginCondition) =>
  condition.compareFields.filter((f) => Boolean(f.sourceFieldCode && f.targetFieldCode));

/**
 * プラグイン条件が実行可能かどうかを判定する。
 * ビューID・照合先アプリID・1つ以上の有効な照合キーが必須。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  return Boolean(
    condition.id &&
      condition.viewId &&
      condition.targetAppId &&
      getValidKeyMappings(condition).length > 0
  );
};

/**
 * 自アプリから取得するフィールドコード一覧を収集する。
 */
export const getSourceFieldCodes = (condition: PluginCondition): string[] => {
  const set = new Set<string>(['$id']);
  for (const key of getValidKeyMappings(condition)) {
    set.add(key.sourceFieldCode);
  }
  for (const field of getValidCompareFields(condition)) {
    set.add(field.sourceFieldCode);
  }
  for (const code of condition.sourceDisplayFieldCodes) {
    if (code) {
      set.add(code);
    }
  }
  if (condition.writeback.enabled) {
    if (condition.writeback.statusFieldCode) set.add(condition.writeback.statusFieldCode);
    if (condition.writeback.diffFieldCode) set.add(condition.writeback.diffFieldCode);
    if (condition.writeback.reconciledAtFieldCode)
      set.add(condition.writeback.reconciledAtFieldCode);
  }
  return Array.from(set);
};

/**
 * 照合先アプリから取得するフィールドコード一覧を収集する。
 */
export const getTargetFieldCodes = (condition: PluginCondition): string[] => {
  const set = new Set<string>(['$id']);
  for (const key of getValidKeyMappings(condition)) {
    set.add(key.targetFieldCode);
  }
  for (const field of getValidCompareFields(condition)) {
    set.add(field.targetFieldCode);
  }
  for (const code of condition.targetDisplayFieldCodes) {
    if (code) {
      set.add(code);
    }
  }
  return Array.from(set);
};
