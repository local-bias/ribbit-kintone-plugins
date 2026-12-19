// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'image-converter',
  port: 6828,
  version: '1.1.0',
  includeNotoSansFont: true,
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'Image Converter Plugin',
    ja: '画像変換プラグイン',
    zh: '图像转换插件',
    'zh-TW': '圖片轉換外掛',
    es: 'Plugin de conversión de imágenes',
    'pt-BR': 'Plugin de conversão de imagem',
    th: 'ปลั๊กอินแปลงภาพ',
  },
  description: {
    en: 'This plugin converts image files to a specified format before uploading them to the file field.',
    ja: '画像ファイルを予め指定した形式に変換した上で、ファイルフィールドにアップロードします。',
    zh: '此插件在将图像文件上传到文件字段之前，将其转换为指定的格式。',
    'zh-TW': '設置可拖放的專用上傳區域，並在壓縮圖片後才進行儲存。',
    es: 'Este complemento convierte archivos de imagen a un formato específico antes de cargarlos en el campo de archivo.',
    'pt-BR':
      'Este plugin converte arquivos de imagem para um formato específico antes de carregá-los no campo de arquivo.',
    th: 'ปลั๊กอินนี้จะแปลงไฟล์ภาพเป็นรูปแบบที่กำหนดก่อนที่จะอัปโหลดไปยังฟิลด์ไฟล์',
  },
});
