// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'simply-copy',
  port: 3547,
  version: '3.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'Field Data Copy Plugin',
    ja: 'フィールドデータコピープラグイン',
    zh: '字段数据复制插件',
    'zh-TW': '欄位資料複製外掛',
    es: 'Complemento de copia de datos de campos',
    'pt-BR': 'Plugin de cópia de dados de campos',
    th: 'ปลั๊กอินคัดลอกข้อมูลฟิลด์',
    ms: 'Pemalam Salin Data Medan',
  },
  description: {
    en: 'A plugin that copies the value of a specific field to another field when a button is pressed.',
    ja: '特定のフィールドの値を、ボタンを押したタイミングで別フィールドへコピーします。',
    zh: '一个在按下按钮时将特定字段的值复制到另一个字段的插件。',
    'zh-TW': '按下按鈕時將特定欄位的值複製到另一個欄位的外掛。',
    es: 'Un complemento que copia el valor de un campo específico a otro campo al presionar un botón.',
    'pt-BR':
      'Um plugin que copia o valor de um campo específico para outro campo quando um botão é pressionado.',
    th: 'ปลั๊กอินที่คัดลอกค่าของฟิลด์ที่ระบุไปยังอีกฟิลด์หนึ่งเมื่อกดปุ่ม',
    ms: 'Pemalam yang menyalin nilai medan tertentu ke medan lain apabila butang ditekan.',
  },
});
