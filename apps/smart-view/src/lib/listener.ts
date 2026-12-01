import { createPluginEventManager } from '@repo/plugin';
import { isProd } from './global';
import { PLUGIN_NAME } from './statics';

export const listener = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd,
});
