// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'uid',
  port: 54583,
  version: '1.3.0',
  includeNotoSansFont: true,
  name: {
    en: 'unique ID plugin',
    ja: 'ユニークIDプラグイン',
    zh: '唯一ID插件',
    'zh-TW': '唯一 ID 外掛',
    es: 'plugin de ID único',
    'pt-BR': 'plugin de ID único',
    th: 'ปลั๊กอิน ID ที่ไม่ซ้ำกัน',
  },
  description: {
    en: 'unique ID plugin',
    ja: '一意なIDを発行するプラグイン',
    zh: '唯一ID插件',
    'zh-TW': '採用主流的 ID 產生演算法，發行不重複的 ID。可用於記錄的自動編號。',
    es: 'plugin de ID único',
    'pt-BR': 'plugin de ID único',
    th: 'ปลั๊กอิน ID ที่ไม่ซ้ำกัน',
  },
});
