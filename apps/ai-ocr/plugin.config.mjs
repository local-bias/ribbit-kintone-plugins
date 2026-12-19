// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'ai-ocr',
  port: 16812,
  version: '1.1.0',
  includeMobile: true,
  includeNotoSansFont: true,
  name: {
    en: 'AI-OCR Auto-Fill Plugin',
    ja: 'AI-OCR自動入力プラグイン',
    zh: 'AI-OCR自动填充插件',
    'zh-TW': 'AI-OCR自動填入外掛',
    es: 'Plugin de autorrelleno AI-OCR',
    'pt-BR': 'Plugin de preenchimento automático AI-OCR',
    th: 'ปลั๊กอินกรอกข้อมูลอัตโนมัติ AI-OCR',
    ms: 'Pemalam Isi Automatik AI-OCR',
  },
  description: {
    en: 'Read images and PDF files with AI-OCR and automatically populate specified or AI-matched Kintone fields.',
    ja: '画像やPDFファイルをAI-OCRで読み取り、指定したフィールドやAIが自動判定したフィールドへ値を自動入力するプラグインです。',
    zh: '使用AI-OCR读取图片和PDF文件，并将结果自动填入指定或AI智能匹配的Kintone字段中。',
    'zh-TW': '使用AI-OCR讀取圖片與PDF檔案，並將結果自動填入指定或AI智慧匹配的Kintone欄位中。',
    es: 'Lee imágenes y archivos PDF con AI-OCR y completa automáticamente los campos especificados o detectados por IA en Kintone.',
    'pt-BR':
      'Lê imagens e arquivos PDF com AI-OCR e preenche automaticamente campos especificados ou identificados por IA no Kintone.',
    th: 'อ่านรูปภาพและไฟล์ PDF ด้วย AI-OCR และกรอกค่าลงในฟิลด์ Kintone ที่กำหนดหรือที่ AI เลือกให้อัตโนมัติ',
    ms: 'Baca imej dan fail PDF dengan AI-OCR serta isi medan Kintone yang ditetapkan atau dipadankan oleh AI secara automatik.',
  },
});
