import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';
import { PLUGIN_ID } from './global';

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): kintone.plugin.Storage => ({
  ignoreFields: [''],
});

export function restorePluginConfig(): kintone.plugin.Storage {
  const restored = primitiveRestore<Partial<kintone.plugin.Storage>>(PLUGIN_ID);
  if (
    !restored ||
    !Array.isArray(restored.ignoreFields) ||
    restored.ignoreFields.length === 0 ||
    !restored.ignoreFields.every((field): field is string => typeof field === 'string')
  ) {
    return createConfig();
  }
  return { ignoreFields: restored.ignoreFields };
}
