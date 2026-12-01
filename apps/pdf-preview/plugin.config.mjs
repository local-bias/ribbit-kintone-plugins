// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'pdf-preview',
  port: 26560,
  version: '1.1.0',
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'PDF Preview Plugin',
    ja: 'PDFプレビュープラグイン',
    zh: 'PDF预览插件',
    'zh-TW': 'PDF預覽插件',
    es: 'Plugin de vista previa de PDF',
    'pt-BR': 'Plugin de visualização de PDF',
    th: 'ปลั๊กอินตัวอย่าง PDF',
  },
  description: {
    en: 'This plugin allows you to preview and print PDF files attached to file fields without downloading them.',
    ja: 'ファイルフィールドに添付されたPDFファイルを、ダウンロードすることなくプレビュー、印刷することができるプラグインです。',
    zh: '此插件允许您预览和打印附加到文件字段的PDF文件，而无需下载它们。',
    'zh-TW': '此插件允許您預覽和列印附加到檔案欄位的PDF檔案，而無需下載它們。',
    es: 'Este complemento le permite previsualizar e imprimir archivos PDF adjuntos a campos de archivo sin descargarlos.',
    'pt-BR':
      'Este plugin permite que você visualize e imprima arquivos PDF anexados a campos de arquivo sem baixá-los.',
    th: 'ปลั๊กอินนี้ช่วยให้คุณสามารถดูตัวอย่างและพิมพ์ไฟล์ PDF ที่แนบมากับฟิลด์ไฟล์ได้โดยไม่ต้องดาวน์โหลด',
  },
});
