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
import { type NumberingRule, validateTemplate } from './numbering';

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
  return (
    Boolean(condition.id) &&
    condition.fieldCode.trim() !== '' &&
    validateTemplate(condition.template) === null
  );
};

/** 設定から番号の決め方を取り出す */
export const toNumberingRule = (condition: PluginCondition): NumberingRule => ({
  template: condition.template,
  digits: condition.digits,
  reset: condition.reset,
  fiscalStartMonth: condition.fiscalStartMonth,
});
