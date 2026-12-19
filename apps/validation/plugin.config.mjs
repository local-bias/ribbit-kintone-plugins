// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'validation',
  port: 65535,
  version: '1.7.0',
  includeNotoSansFont: true,
  name: {
    en: 'Validation Plugin',
    ja: '入力チェックプラグイン',
    zh: '输入验证插件',
    'zh-TW': '輸入檢查外掛',
    es: 'Plugin de validación',
    'pt-BR': 'Plugin de validação',
    th: 'ปลั๊กอินตรวจสอบข้อมูล',
  },
  description: {
    en: 'A plugin that provides flexible input validation for Kintone records.',
    ja: 'レコードの入力内容に対して柔軟なバリデーションチェックを行うプラグインです。必須入力、文字数制限、正規表現パターンなど、様々なチェックルールを設定できます。',
    zh: '为Kintone记录提供灵活的输入验证的插件。',
    'zh-TW': '可針對表單的輸入內容設定彈性驗證規則的外掛。能實作標準功能無法達成的複雜條件檢查。',
    es: 'Un plugin que proporciona validación de entrada flexible para registros de Kintone.',
    'pt-BR': 'Um plugin que fornece validação de entrada flexível para registros do Kintone.',
    th: 'ปลั๊กอินที่ให้การตรวจสอบข้อมูลที่ยืดหยุ่นสำหรับบันทึก Kintone',
  },
});
