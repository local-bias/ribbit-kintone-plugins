// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'gdrive-connect',
  port: 37199,
  version: '0.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'Google Drive Connect',
    ja: 'Googleドライブ連携プラグイン',
    zh: 'Google Drive 集成插件',
    'zh-TW': 'Google Drive 集成插件',
    es: 'Complemento de integración de Google Drive',
    'pt-BR': 'Plugin de integração com o Google Drive',
    th: 'ปลั๊กอินเชื่อมต่อ Google Drive',
  },
  description: {
    en: 'Google Drive Integration Plugin',
    ja: 'Googleドライブと連携するプラグインです',
    zh: 'Google Drive 集成插件',
    'zh-TW': 'Google Drive 集成插件',
    es: 'Complemento de integración de Google Drive',
    'pt-BR': 'Plugin de integração com o Google Drive',
    th: 'แม่แบบปลั๊กอิน',
  },
});
