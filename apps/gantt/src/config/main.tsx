import { renderPluginConfig } from '@repo/shadow-dom';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import configCss from '../styles/config.css?inline';
import App from './app';

renderPluginConfig(<App />, {
  key: PLUGIN_ID,
  css: configCss,
  errorMessage: t('common.config.error.rootNotFound'),
});
