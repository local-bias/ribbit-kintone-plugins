// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'reconciliation',
  port: 16807,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Data Reconciliation Plugin',
    ja: 'データ照合・差異チェックプラグイン',
    zh: '数据核对与差异检查插件',
    'zh-TW': '資料核對與差異檢查外掛程式',
    es: 'Complemento de Conciliación de Datos',
    'pt-BR': 'Plugin de Conciliação de Dados',
    th: 'ปลั๊กอินตรวจสอบความตรงกันของข้อมูล',
    ms: 'Pemalam Penyesuaian Data',
  },
  description: {
    en: 'Reconcile data across two kintone apps, extract discrepancies with configurable tolerances, and display or save interactive summaries.',
    ja: '2つのアプリのデータを照合し、不一致データだけを抽出してサマリー表示・許容誤差設定・結果保存ができるプラグインです。',
    zh: '核对两个应用的数据，按容差提取差异项，并以直观摘要展示及保存核对结果。',
    'zh-TW': '核對兩個應用程式的資料，依容差提取差異項目，並以直覺摘要檢視與儲存核對結果。',
    es: 'Concilia datos entre dos aplicaciones de kintone, extrae discrepancias con tolerancias configurables y guarda resúmenes.',
    'pt-BR':
      'Concilie dados entre dois aplicativos kintone, extraia divergências com tolerâncias configuráveis e salve resumos.',
    th: 'เปรียบเทียบข้อมูลระหว่างสองแอป kintone คัดแยกข้อมูลที่ไม่ตรงกันพร้อมตั้งค่าค่าความคลาดเคลื่อนและบันทึกผลลัพธ์',
    ms: 'Padankan data antara dua aplikasi kintone, ekstrak percanggahan dengan toleransi boleh laras, dan simpan ringkasan.',
  },
});
