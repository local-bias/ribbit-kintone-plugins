import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';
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
 * プラグイン設定を復元します
 * エラーが発生した場合は、エラー情報と共にデフォルト設定を返却します
 */
export const restorePluginConfig = (): { config: PluginConfig; error?: Error } => {
  try {
    const savedConfig = primitiveRestore<AnyPluginConfig>(PLUGIN_ID);

    if (!savedConfig) {
      console.warn('⚠️ 保存された設定が見つかりません。デフォルト設定を使用します。');
      return { config: createConfig() };
    }

    const migratedConfig = migrateConfig(savedConfig);
    return { config: migratedConfig };
  } catch (error) {
    console.error('❌ プラグイン設定の復元中にエラーが発生しました', error);
    const configError =
      error instanceof Error
        ? error
        : new Error(`プラグイン設定の復元に失敗しました: ${String(error)}`);

    return {
      config: createConfig(),
      error: configError,
    };
  }
};

/**
 * プラグイン設定が有効かどうかを判定する
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  return !!(condition.viewId && condition.titleFieldCode && condition.statusFieldCode);
};

/**
 * デスクトップ側でプラグイン条件が使用可能かどうかを判定する
 */
export const isUsagePluginConditionMet = (condition: PluginCondition): boolean => {
  return isPluginConditionMet(condition);
};

/** カンバンボードのカスタムビューに埋め込むルート要素ID */
export const VIEW_ROOT_ID = 'ribbit-kanban-root';

/**
 * 条件から取得対象のフィールドコード一覧を生成する。
 * カード表示・期限・優先度・ソート・グループ化など、すべての任意フィールドを含める。
 */
export const getConditionFieldCodes = (condition: PluginCondition): string[] =>
  [
    condition.titleFieldCode,
    condition.statusFieldCode,
    condition.assigneeFieldCode,
    condition.descriptionFieldCode,
    condition.sortFieldCode,
    condition.columnGroupFieldCode,
    condition.deadlineFieldCode,
    condition.priorityFieldCode,
    ...condition.cardDisplayFieldCodes,
  ].filter(Boolean);
