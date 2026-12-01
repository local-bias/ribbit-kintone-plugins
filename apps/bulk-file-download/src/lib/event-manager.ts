import { createPluginEventManager } from '@repo/plugin';
import { PLUGIN_NAME } from './constants';
import { isProd } from './global';
import { t } from './i18n';

export const manager = createPluginEventManager({
  pluginName: PLUGIN_NAME,
  isProd,
  errorMessage: () => t('error.pluginError', PLUGIN_NAME),
  errorLogLabel: () => t('error.label'),
});
