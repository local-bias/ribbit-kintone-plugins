// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'version-migration',
  port: 1111,
  version: '0.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'Plugin Version Update Reminder',
    ja: 'バージョン更新通知用プラグイン',
  },
  description: {
    en: 'Reminds users when a plugin update is available.',
    ja: 'プラグインの新しいバージョンが公開されていることを利用者に通知します。',
  },
});
