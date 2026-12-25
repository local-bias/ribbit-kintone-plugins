import { createPluginEventManager } from '@repo/plugin';
import { PLUGIN_NAME } from './constants';
import { t } from './i18n-plugin';

export const manager = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd: process.env.NODE_ENV === 'production',
  errorMessage: () => t('common.error.pluginError', PLUGIN_NAME),
  logPrefix: false,
});
