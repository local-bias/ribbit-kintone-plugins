// @ts-check
const hp = 'https://konomi.app';
const cdn = 'https://kintone-plugin.konomi.app';
const key = 'version-migration';

/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  id: `ribbit-kintone-plugin-${key}`,
  pluginReleasePageUrl: `https://ribbit.konomi.app/kintone-plugin/`,
  server: {
    port: 1111,
  },
  manifest: {
    base: {
      manifest_version: 1,
      version: '0.1.0',
      type: 'APP',
      name: { en: 'Plugin Version Update Reminder', ja: 'バージョン更新通知用プラグイン' },
      description: {
        en: 'Reminds users when a plugin update is available.',
        ja: 'プラグインの説明をここに記載します',
      },
      icon: 'icon.png',
      homepage_url: { ja: hp, en: hp },
      config: {
        html: 'config.html',
        required_params: [],
      },
    },
    prod: {
      desktop: {
        js: [`${cdn}/common/desktop.js`, `${cdn}/${key}/desktop.js`],
        css: [`${cdn}/common/desktop.css`, `${cdn}/${key}/desktop.css`],
      },
      mobile: {
        js: [`${cdn}/common/desktop.js`, `${cdn}/${key}/desktop.js`],
        css: [`${cdn}/common/desktop.css`, `${cdn}/${key}/desktop.css`],
      },
      config: {
        js: [`${cdn}/common/config.js`, `${cdn}/${key}/config.js`],
        css: [`${cdn}/common/config.css`, `${cdn}/${key}/config.css`],
      },
    },
    standalone: {
      desktop: { js: ['desktop.js'], css: ['desktop.css'] },
      mobile: { js: ['desktop.js'], css: ['desktop.css'] },
      config: { js: ['config.js'], css: ['config.css'] },
    },
  },
});
