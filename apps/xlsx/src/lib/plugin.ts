import { createRestorePluginConfig } from '@repo/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import { isProd, PLUGIN_ID } from './global';
import { createConfig, migrateConfig } from './plugin-config';

export {
  createConfig,
  getConditionField,
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
} from './plugin-config';

/**
 * プラグインの設定情報を復元します
 */
export const restorePluginConfig = createRestorePluginConfig<AnyPluginConfig, PluginConfig>({
  pluginId: PLUGIN_ID,
  createConfig,
  migrateConfig,
  debug: !isProd,
});
