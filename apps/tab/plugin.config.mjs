// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'tab',
  port: 6327,
  version: '3.3.0',
  includeNotoSansFont: true,
  name: {
    en: 'Vertical Tab Plugin',
    ja: '垂直タブプラグイン',
    zh: '垂直标签插件',
    'zh-TW': '頁籤顯示外掛',
    es: 'Complemento de pestañas verticales',
    'pt-BR': 'Plugin de guia vertical',
    th: 'ปลั๊กอินแท็บแนวตั้ง',
    ms: 'Pemalam Tab Menegak',
  },
  description: {
    en: 'Adds vertical tabs that follow the scroll to the record screen, and switches the fields shown for each tab.',
    ja: 'レコード画面にスクロールへ追従する垂直方向のタブを追加し、タブごとに表示するフィールドを切り替えます',
    zh: '在记录界面添加跟随滚动的垂直标签，并按标签切换显示的字段。',
    'zh-TW': '實作可隨捲動固定顯示的垂直頁籤，用於切換顯示的欄位群組。',
    es: 'Agrega pestañas verticales que siguen el desplazamiento a la pantalla de registro y cambia los campos mostrados en cada pestaña.',
    'pt-BR':
      'Adiciona guias verticais que acompanham a rolagem à tela de registro e alterna os campos exibidos em cada guia.',
    th: 'เพิ่มแท็บแนวตั้งที่เลื่อนตามหน้าจอระเบียน และสลับฟิลด์ที่แสดงในแต่ละแท็บ',
    ms: 'Menambah tab menegak yang mengikut skrol pada skrin rekod, dan menukar medan yang dipaparkan bagi setiap tab.',
  },
});
