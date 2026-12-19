// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'attachment-preview',
  port: 45381,
  version: '1.0.0',
  includeNotoSansFont: true,
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'Attachment File Preview Plugin',
    ja: '添付ファイルプレビュープラグイン',
    zh: '附件文件预览插件',
    'zh-TW': '附件文件預覽插件',
    es: 'Plugin de vista previa de archivos adjuntos',
    'pt-BR': 'Plugin de visualização de arquivos anexados',
    th: 'ปลั๊กอินตัวอย่างไฟล์แนบ',
  },
  description: {
    en: 'This plugin lets you preview a wide range of attached file formats (images, PDF, Office documents, audio, video, text, archives, and more) uploaded to a file field, without downloading them.',
    ja: 'ファイルフィールドにアップロードした様々な形式の添付ファイル（画像・PDF・Officeドキュメント・音声・動画・テキスト・アーカイブなど）を、ダウンロードすることなくプレビューできるプラグインです。',
    zh: '此插件允许您预览上传到文件字段的多种格式的附件（图像、PDF、Office文档、音频、视频、文本、压缩包等），而无需下载它们。',
    'zh-TW':
      '此插件允許您預覽上傳到文件字段的多種格式的附件（圖像、PDF、Office文檔、音訊、視訊、文字、壓縮檔等），而無需下載它們。',
    es: 'Este complemento le permite previsualizar una amplia variedad de formatos de archivos adjuntos (imágenes, PDF, documentos de Office, audio, video, texto, archivos comprimidos y más) sin descargarlos.',
    'pt-BR':
      'Este plugin permite visualizar uma ampla variedade de formatos de arquivos anexados (imagens, PDF, documentos do Office, áudio, vídeo, texto, arquivos compactados e muito mais) sem baixá-los.',
    th: 'ปลั๊กอินนี้ช่วยให้คุณสามารถดูตัวอย่างไฟล์แนบหลากหลายรูปแบบ (รูปภาพ, PDF, เอกสาร Office, เสียง, วิดีโอ, ข้อความ, ไฟล์บีบอัด และอื่น ๆ) ได้โดยไม่ต้องดาวน์โหลด',
  },
});
