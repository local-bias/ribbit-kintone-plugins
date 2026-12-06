import { renderPluginConfig } from '@repo/shadow-dom';
import { PLUGIN_ID } from '@/lib/global';
import configCss from '../styles/config.css?inline';
import App from './app';

renderPluginConfig(<App />, {
  key: PLUGIN_ID,
  css: configCss,
  errorMessage: 'フォームの描画に失敗しました',
});
