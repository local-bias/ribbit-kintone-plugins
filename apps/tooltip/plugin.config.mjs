// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'tooltip',
  port: 3940,
  version: '4.0.0',
  includeNotoSansFont: true,
  homepageUrl: 'https://konomi.app/',
  name: {
    en: 'Tool chip plugin',
    ja: 'ツールチップ プラグイン',
    zh: '工具提示插件',
    'zh-TW': '工具提示外掛',
    es: 'Complemento de herramienta',
    'pt-BR': 'Complemento de ferramenta',
    th: 'ปลั๊กอินเครื่องมือ',
  },
  description: {
    en: 'Add an icon to a specific field and display a hint when the cursor is combined.',
    ja: '特定のフィールドにアイコンを追加し、カーソルを合わせた際にヒントを表示します。',
    zh: '将图标添加到特定字段并在您将鼠标悬停在该字段上时显示提示',
    'zh-TW': '在指定欄位附近加入圖示，游標移上時顯示提示說明。可作為標籤欄位的替代方案使用。',
    es: 'Agrega un icono a un campo específico y muestra una pista cuando el cursor se combina.',
    'pt-BR':
      'Adicione um ícone a um campo específico e exiba uma dica quando o cursor for combinado.',
    th: 'เพิ่มไอคอนไปยังฟิลด์เฉพาะและแสดงคำแนะนำเมื่อเคอร์เซอร์รวมกัน',
  },
});
