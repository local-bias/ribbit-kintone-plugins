import { createStyleSheet, mountPluginConfig } from '@repo/shadow-dom';
import invariant from 'tiny-invariant';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import configCss from '../styles/config.css?inline';
import App from './app';

const container = document.getElementById('settings');
invariant(container, t('common.config.error.rootNotFound'));

// Tailwind は Shadow Root で使える形に変換して config.js に同梱している（postcss.config.mjs）
mountPluginConfig({
  container,
  key: PLUGIN_ID,
  styleSheets: [createStyleSheet(configCss)],
}).render(<App />);
