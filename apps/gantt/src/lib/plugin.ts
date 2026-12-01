import { createRestorePluginConfig } from '@repo/plugin';
import { ganttEdition } from '#edition';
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
 * @returns {config: PluginConfig, error?: Error} プラグイン設定とエラー情報
 */
export const restorePluginConfig = createRestorePluginConfig<AnyPluginConfig, PluginConfig>({
  pluginId: PLUGIN_ID,
  createConfig,
  migrateConfig,
});

/**
 * プラグイン設定が有効かどうかを判定する（設定画面でのペースト検証等に使用）
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  return !!(
    condition.viewId &&
    condition.titleFieldCode &&
    condition.startDateFieldCode &&
    condition.endDateFieldCode
  );
};

/**
 * デスクトップ側でプラグイン条件が使用可能かどうかを判定する
 */
export const isUsagePluginConditionMet = (condition: PluginCondition): boolean => {
  return isPluginConditionMet(condition);
};

/** ガントチャートのカスタムビューに埋め込むルート要素ID */
export const VIEW_ROOT_ID = 'ribbit-gantt-root';

/** 条件からカテゴリのフィールドコード一覧を取得 */
export function getCategoryFieldCodes(condition: PluginCondition): string[] {
  return condition.categories.map((c) => c.fieldCode).filter(Boolean);
}

/** ガント表示に必要なレコード取得フィールドコード一覧を取得 */
export function getGanttRecordFieldCodes(condition: PluginCondition): string[] {
  const fields = [
    condition.titleFieldCode,
    condition.startDateFieldCode,
    condition.endDateFieldCode,
    condition.assigneeFieldCode,
    ...getCategoryFieldCodes(condition),
    condition.progressFieldCode,
    condition.categorySortFieldCode,
    ganttEdition.features.dependencies ? condition.dependencyFieldCode : '',
    ...condition.tooltipFieldCodes,
  ].filter(Boolean);

  return Array.from(new Set(fields));
}
