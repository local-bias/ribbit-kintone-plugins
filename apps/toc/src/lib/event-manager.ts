import { createPluginEventManager } from '@repo/plugin';
import { PLUGIN_NAME } from './constants';

export const manager = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd: process.env.NODE_ENV === 'production',
  logPrefix: false,
});
