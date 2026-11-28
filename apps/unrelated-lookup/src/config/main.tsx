import { createStyleSheet, mountPluginConfig } from '@repo/shadow-dom';
import { PLUGIN_ID } from '@/lib/global';
import configCss from '../styles/config.css?inline';
import App from './app';

const container = document.getElementById('settings');
if (!container) {
  throw new Error('フォームの描画に失敗しました');
}

// Tailwind は Shadow Root で使える形に変換して config.js に同梱している（postcss.config.mjs）
mountPluginConfig({
  container,
  key: PLUGIN_ID,
  styleSheets: [createStyleSheet(configCss)],
}).render(<App />);
