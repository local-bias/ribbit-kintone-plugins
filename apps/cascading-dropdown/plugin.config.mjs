// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'cascading-dropdown',
  port: 16819,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Cascading Dropdown Plugin',
    ja: 'ドロップダウン連動プラグイン',
    zh: '下拉列表联动插件',
    'zh-TW': '下拉式選單連動外掛',
    es: 'Plugin de listas desplegables en cascada',
    'pt-BR': 'Plugin de listas suspensas em cascata',
    th: 'ปลั๊กอินดรอปดาวน์แบบเชื่อมโยง',
    ms: 'Pemalam Senarai Junam Berangkai',
  },
  description: {
    en: 'Narrows the choices of a child dropdown to match the value picked in a parent dropdown, without a separate master app.',
    ja: '大分類のドロップダウンで選んだ値に合わせて、小分類のドロップダウンで選べる選択肢を絞り込みます。参照用のマスタアプリはいりません。',
    zh: '根据大分类下拉列表所选的值自动筛选小分类下拉列表的可选项，无需准备主数据应用。',
    'zh-TW': '依據大分類下拉式選單所選的值自動篩選小分類下拉式選單的可選項，無須準備主檔應用程式。',
    es: 'Filtra las opciones de un campo desplegable secundario según el valor seleccionado en el campo principal, sin necesidad de una aplicación maestra.',
    'pt-BR':
      'Filtra as opções de uma lista suspensa secundária de acordo com o valor escolhido no campo principal, sem precisar de um aplicativo mestre.',
    th: 'กรองตัวเลือกของดรอปดาวน์ย่อยให้ตรงกับค่าที่เลือกในดรอปดาวน์หลัก โดยไม่ต้องสร้างแอปข้อมูลหลักแยกต่างหาก',
    ms: 'Menapis pilihan senarai junam anak mengikut nilai yang dipilih pada senarai junam induk tanpa memerlukan aplikasi induk berasingan.',
  },
});
