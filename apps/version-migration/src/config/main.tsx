import { renderShadowConfig } from '@repo/design-system/shadow';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import configCss from '../styles/config.css?inline';
import App from './app';

renderShadowConfig(<App />, {
  key: config.id,
  css: configCss,
  errorMessage: t('common.config.error.rootNotFound'),
});
