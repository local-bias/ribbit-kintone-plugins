// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'slider',
  port: 14182,
  version: '1.2.0',
  includeNotoSansFont: true,
  name: {
    en: 'Slider Input Plugin',
    ja: 'スライダープラグイン',
    zh: '滑块输入插件',
    'zh-TW': '滑桿輸入外掛',
    es: 'Complemento de entrada con deslizador',
    'pt-BR': 'Plugin de entrada com controle deslizante',
    th: 'ปลั๊กอินป้อนค่าด้วยแถบเลื่อน',
    ms: 'Pemalam Input Gelangsar',
  },
  description: {
    en: 'Implement slider-based input for numeric fields in Kintone.',
    ja: '数値フィールドにスライダーを使った入力を実装します。',
    zh: '为数字字段实现基于滑块的输入功能。',
    'zh-TW': '為數值欄位實作滑桿輸入功能。',
    es: 'Implementa una entrada mediante deslizador para campos numéricos en Kintone.',
    'pt-BR': 'Implementa entrada com controle deslizante para campos numéricos no Kintone.',
    th: 'เพิ่มการป้อนค่าด้วยแถบเลื่อนสำหรับฟิลด์ตัวเลขใน Kintone',
    ms: 'Laksanakan input berasaskan gelangsar untuk medan nombor dalam Kintone.',
  },
});
