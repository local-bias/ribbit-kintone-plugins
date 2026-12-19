import { createPluginEventManager } from '@repo/plugin';
import { isProd } from './global';
import { PLUGIN_NAME } from './static';

export const listener = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd,
});
