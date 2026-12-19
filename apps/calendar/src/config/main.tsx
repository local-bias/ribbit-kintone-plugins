import { renderShadowConfig } from '@repo/design-system/shadow';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import configCss from '../styles/config.css?inline';
import App from './app';

renderShadowConfig(<App />, {
  key: PLUGIN_ID,
  css: configCss,
  errorMessage: t('config.error.rootElementNotFound'),
});
