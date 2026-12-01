// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'uid',
  port: 54583,
  version: '1.2.0',
  name: {
    en: 'unique ID plugin',
    ja: 'ユニークIDプラグイン',
    zh: '唯一ID插件',
    'zh-TW': '唯一ID插件',
    es: 'plugin de ID único',
    'pt-BR': 'plugin de ID único',
    th: 'ปลั๊กอิน ID ที่ไม่ซ้ำกัน',
  },
  description: {
    en: 'unique ID plugin',
    ja: '一意なIDを発行するプラグイン',
    zh: '唯一ID插件',
    'zh-TW': '唯一ID插件',
    es: 'plugin de ID único',
    'pt-BR': 'plugin de ID único',
    th: 'ปลั๊กอิน ID ที่ไม่ซ้ำกัน',
  },
});
