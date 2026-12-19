// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'zip-preview',
  port: 55381,
  version: '1.1.0',
  includeNotoSansFont: true,
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'ZIP File Preview Plugin',
    ja: 'ZIPファイルプレビュープラグイン',
    zh: 'ZIP文件预览插件',
    'zh-TW': 'ZIP 預覽外掛',
    es: 'Plugin de vista previa de archivos ZIP',
    'pt-BR': 'Plugin de visualização de arquivos ZIP',
    th: 'ปลั๊กอินตัวอย่างไฟล์ ZIP',
  },
  description: {
    en: 'This plugin allows you to preview the contents of a ZIP file uploaded to a file field without downloading it.',
    ja: 'ファイルフィールドにアップロードしたZIPファイルを、ダウンロードすることなく中身をプレビューすることができるプラグインです。',
    zh: '此插件允许您预览上传到文件字段的ZIP文件的内容，而无需下载它。',
    'zh-TW': '無須下載即可預覽、列印上傳至檔案欄位的 ZIP 檔案的外掛。',
    es: 'Este complemento le permite previsualizar el contenido de un archivo ZIP cargado en un campo de archivo sin descargarlo.',
    'pt-BR':
      'Este plugin permite que você visualize o conteúdo de um arquivo ZIP enviado para um campo de arquivo sem baixá-lo.',
    th: 'ปลั๊กอินนี้ช่วยให้คุณสามารถดูเนื้อหาของไฟล์ ZIP ที่อัปโหลดไปยังฟิลด์ไฟล์ได้โดยไม่ต้องดาวน์โหลด',
  },
});
