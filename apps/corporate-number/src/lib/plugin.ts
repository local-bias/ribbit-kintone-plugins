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
 * 法人番号またはインボイス登録番号の少なくとも1つが設定されており、
 * いずれかのトリガーが有効な場合に条件を満たすとみなす。
 */
export const isPluginConditionMet = (condition: PluginCondition): boolean => {
  const hasInputField = Boolean(
    condition.corporateNumberFieldCode || condition.invoiceNumberFieldCode
  );
  const hasTrigger =
    condition.triggerOnChange || (condition.triggerOnButton && Boolean(condition.buttonSpaceId));
  return Boolean(condition.id) && hasInputField && hasTrigger;
};
