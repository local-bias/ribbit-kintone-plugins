// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'my-theme',
  port: 16803,
  version: '0.1.1',
  includeNotoSansFont: true,
  name: {
    en: 'my theme',
    ja: 'マイテーマ',
    zh: '我的主题',
    'zh-TW': '我的主題',
    es: 'mi tema',
    'pt-BR': 'meu tema',
    th: 'ธีมของฉัน',
  },
  description: {
    en: 'Plugin to apply a custom theme.',
    ja: '独自のテーマを適用するプラグインです。',
    zh: '应用自定义主题的插件。',
    'zh-TW': '應用自定義主題的插件。',
    es: 'Plugin para aplicar un tema personalizado.',
    'pt-BR': 'Plugin para aplicar um tema personalizado.',
    th: 'ปลั๊กอินสำหรับใช้ธีมที่กำหนดเอง',
  },
});
