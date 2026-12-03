// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'concatenation',
  port: 24606,
  version: '1.3.0',
  homepageUrl: 'https://konomi.app/',
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'String Concatenation Plugin',
    ja: '文字列結合プラグイン',
    zh: '字符串拼接插件',
    'zh-TW': '字串合併外掛',
    es: 'Complemento de concatenación de cadenas',
    'pt-BR': 'Plugin de Concatenação de String',
    th: 'ปลั๊กอินการเชื่อมต่อสตริง',
  },
  description: {
    en: 'Perform flexible string concatenation with fields that cannot be used in normal calculations or with app information',
    ja: '通常の計算では使用できないフィールドや、アプリ情報など、柔軟な文字列の結合を行います',
    zh: '使用无法在常规计算中使用的字段或应用程序信息进行灵活的字符串拼接',
    'zh-TW':
      '可合併標準計算功能無法使用的欄位，或是經過格式化的日期、日期時間、時間欄位，提供彈性的合併設定。',
    es: 'Realiza una concatenación de cadenas flexible con campos que no se pueden usar en cálculos normales o con información de la aplicación',
    'pt-BR':
      'Realize a concatenação de string flexível com campos que não podem ser usados em cálculos normais ou com informações do aplicativo',
    th: 'ทำการเชื่อมต่อสตริงที่ยืดหยุ่นด้วยฟิลด์ที่ไม่สามารถใช้ในการคำนวณปกติหรือข้อมูลแอป',
  },
});
