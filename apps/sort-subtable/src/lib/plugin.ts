import { createRestorePluginConfig } from '@repo/plugin';
import { PLUGIN_ID } from './global';

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): kintone.plugin.Storage => ({
  ignoreFields: [''],
});

export const migrateConfig = (
  restored: Partial<kintone.plugin.Storage>
): kintone.plugin.Storage => {
  if (
    !restored ||
    !Array.isArray(restored.ignoreFields) ||
    restored.ignoreFields.length === 0 ||
    !restored.ignoreFields.every((field): field is string => typeof field === 'string')
  ) {
    return createConfig();
  }
  return { ignoreFields: restored.ignoreFields };
};

export const restorePluginConfig = createRestorePluginConfig<
  Partial<kintone.plugin.Storage>,
  kintone.plugin.Storage
>({
  pluginId: PLUGIN_ID,
  createConfig,
  migrateConfig,
});
