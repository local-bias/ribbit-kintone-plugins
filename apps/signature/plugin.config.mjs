// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'signature',
  port: 16806,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Handwriting Signature Plugin',
    ja: '手書き署名プラグイン',
    zh: '手写签名插件',
    'zh-TW': '手寫簽名外掛',
    es: 'Plugin de Firma Manuscrita',
    'pt-BR': 'Plugin de Assinatura Manuscrita',
    th: 'ปลั๊กอินลายเซ็นด้วยลายมือ',
    ms: 'Plugin Tandatangan Tulisan Tangan',
  },
  description: {
    en: 'Draw handwritten signatures on desktop and mobile screens and save them to attachment fields in PNG, WebP, AVIF, or JPEG format.',
    ja: 'PC・モバイルの画面上で手書き署名を描画し、PNG・WebP・AVIF・JPEG形式で添付ファイルフィールドへ保存できるプラグインです。',
    zh: '在电脑和移动端屏幕上绘制手写签名，并以 PNG、WebP、AVIF 或 JPEG 格式保存到附件字段。',
    'zh-TW':
      '在電腦與行動裝置畫面上繪製手寫簽名，並以 PNG、WebP、AVIF 或 JPEG 格式儲存至附件欄位。',
    es: 'Dibuja firmas manuscritas en pantallas de escritorio y móviles y guárdalas en campos de archivos adjuntos en formato PNG, WebP, AVIF o JPEG.',
    'pt-BR':
      'Desenhe assinaturas manuscritas em telas de desktop e dispositivos móveis e salve-as em campos de anexo nos formatos PNG, WebP, AVIF ou JPEG.',
    th: 'วาดลายเซ็นด้วยลายมือบนหน้าจอเดสก์ท็อปและมือถือ แล้วบันทึกลงในฟิลด์ไฟล์แนบในรูปแบบ PNG, WebP, AVIF หรือ JPEG',
    ms: 'Lukis tandatangan tulisan tangan pada skrin desktop dan mudah alih serta simpannya ke medan lampiran dalam format PNG, WebP, AVIF atau JPEG.',
  },
});
