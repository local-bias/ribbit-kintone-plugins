// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'age',
  port: 2156,
  version: '3.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'Age Calculation Plugin',
    ja: '年齢自動計算プラグイン',
    zh: '年龄自动计算插件',
    'zh-TW': '年齡自動計算外掛',
    es: 'Complemento de cálculo de edad',
    'pt-BR': 'Plugin de cálculo de idade',
    th: 'ปลั๊กอินคำนวณอายุอัตโนมัติ',
    ms: 'Pemalam Pengiraan Umur',
  },
  description: {
    en: 'Associate the date field with the age field and automatically calculate the age when the date field is changed.',
    ja: '日付フィールドと年齢フィールドを紐づけ、日付フィールドが変更されたタイミングで年齢を自動計算します。',
    zh: '将日期字段与年龄字段关联起来，在日期字段更改时自动计算年龄。',
    'zh-TW': '將日期欄位與年齡欄位關聯，在日期欄位變更時自動計算年齡。',
    es: 'Asocia el campo de fecha con el campo de edad y calcula automáticamente la edad cuando cambia el campo de fecha.',
    'pt-BR':
      'Associa o campo de data ao campo de idade e calcula automaticamente a idade quando o campo de data é alterado.',
    th: 'เชื่อมโยงฟิลด์วันที่กับฟิลด์อายุและคำนวณอายุโดยอัตโนมัติเมื่อฟิลด์วันที่เปลี่ยนแปลง',
    ms: 'Kaitkan medan tarikh dengan medan umur dan kira umur secara automatik apabila medan tarikh berubah.',
  },
});
