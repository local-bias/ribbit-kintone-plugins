import { createPluginEventManager } from '@repo/plugin';
import { t } from './i18n-plugin';
import { PLUGIN_NAME } from './static';

export const listener = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd: process.env.NODE_ENV === 'production',
  errorMessage: () => t('common.error.pluginError', PLUGIN_NAME),
  logPrefix: false,
});
