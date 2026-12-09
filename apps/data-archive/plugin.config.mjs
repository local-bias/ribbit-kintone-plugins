// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'data-archive',
  port: 16809,
  version: '2.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Data Archive Plugin',
    ja: 'データアーカイブプラグイン',
    zh: '数据归档插件',
    'zh-TW': '資料封存外掛',
    es: 'Plugin de Archivo de Datos',
    'pt-BR': 'Plugin de Arquivamento de Dados',
    th: 'ปลั๊กอินจัดเก็บข้อมูลถาวร',
    ms: 'Plugin Arkib Data',
  },
  description: {
    en: 'Export kintone app records, schemas, attachments, and relation metadata into a portable offline-ready archive (ZIP + SQLite).',
    ja: 'kintoneアプリのレコード・スキーマ・添付ファイル・関連アプリ情報をオフライン閲覧可能なアーカイブ（ZIP + SQLite）として書き出します。',
    zh: '将 kintone 应用的记录、字段定义、附件和关联应用信息导出为可离线浏览的归档文件（ZIP + SQLite）。',
    'zh-TW':
      '將 kintone 應用程式的記錄、欄位定義、附件與關聯應用程式資訊匯出為可離線檢視的封存檔（ZIP + SQLite）。',
    es: 'Exporta registros, esquemas, archivos adjuntos y relaciones de apps de kintone a un archivo portable sin conexión (ZIP + SQLite).',
    'pt-BR':
      'Exporte registros, esquemas, anexos e relações de aplicativos kintone para um arquivo portátil offline (ZIP + SQLite).',
    th: 'ส่งออกระเบียน โครงสร้าง ไฟล์แนบ และความสัมพันธ์ของแอป kintone เป็นไฟล์เก็บถาวรแบบออฟไลน์ (ZIP + SQLite)',
    ms: 'Eksport rekod, skema, lampiran dan hubungan aplikasi kintone ke dalam arkib luar talian mudah alih (ZIP + SQLite).',
  },
});
