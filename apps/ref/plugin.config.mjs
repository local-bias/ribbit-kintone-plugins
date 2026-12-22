// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'ref',
  port: 20608,
  version: '1.2.0',
  includeNotoSansFont: true,
  name: {
    en: 'Related Field Display Plugin',
    ja: '関連フィールド表示プラグイン',
    zh: '相关字段显示插件',
    'zh-TW': '關聯欄位顯示外掛',
    es: 'Complemento de visualización de campos relacionados',
    'pt-BR': 'Plugin de exibição de campos relacionados',
    th: 'ปลั๊กอินแสดงฟิลด์ที่เกี่ยวข้อง',
    ms: 'Pemalam Paparan Medan Berkaitan',
  },
  description: {
    en: 'Display field information on the detail screen from an application that has a one-to-one relationship with specific key information.',
    ja: '特定のキー情報が一対一に紐づくようなアプリから、フィールド情報を詳細画面に表示します。',
    zh: '在与特定关键信息具有一对一关系的应用程序的详细信息屏幕上显示字段信息。',
    'zh-TW': '在詳細畫面顯示與特定鍵值一對一關聯之其他應用程式的欄位資訊。',
    es: 'Muestra información de campos en la pantalla de detalles desde una aplicación que tiene una relación uno a uno mediante una clave específica.',
    'pt-BR':
      'Exibe informações de campos na tela de detalhes a partir de um aplicativo que possui relacionamento um-para-um com uma chave específica.',
    th: 'แสดงข้อมูลฟิลด์บนหน้ารายละเอียดจากแอปที่มีความสัมพันธ์แบบหนึ่งต่อหนึ่งด้วยคีย์ที่กำหนด',
    ms: 'Paparkan maklumat medan pada skrin butiran daripada aplikasi yang mempunyai hubungan satu-ke-satu dengan kunci tertentu.',
  },
});
