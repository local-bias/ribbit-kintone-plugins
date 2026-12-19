// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'bulk-file-download',
  port: 7734,
  version: '1.2.0',
  includeNotoSansFont: true,
  name: {
    en: 'Bulk File Download Plugin',
    ja: '添付ファイル一括ダウンロードプラグイン',
    zh: '批量文件下载插件',
    'zh-TW': '附件批次下載外掛',
    es: 'Plugin de descarga masiva de archivos',
    'pt-BR': 'Plugin de download em massa de arquivos',
    th: 'ปลั๊กอินดาวน์โหลดไฟล์แนบทั้งหมด',
  },
  description: {
    en: 'Download multiple attachment files at once as a ZIP archive.',
    ja: '複数の添付ファイルをZIPファイルにまとめて一括ダウンロードできるプラグインです。',
    zh: '将多个附件文件打包为ZIP文件一次性下载。',
    'zh-TW': '可一次批次下載附件檔案的外掛。',
    es: 'Descargue varios archivos adjuntos a la vez como un archivo ZIP.',
    'pt-BR': 'Baixe vários arquivos anexos de uma só vez como um arquivo ZIP.',
    th: 'ดาวน์โหลดไฟล์แนบหลายไฟล์พร้อมกันเป็นไฟล์ ZIP',
  },
});
