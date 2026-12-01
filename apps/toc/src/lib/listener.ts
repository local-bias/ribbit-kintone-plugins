import { createPluginEventManager } from '@repo/plugin';
import { PLUGIN_NAME } from './static';

export const listener = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd: process.env.NODE_ENV === 'production',
  logPrefix: false,
});
