// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'sort-subtable',
  port: 11335,
  version: '1.3.1',
  homepageUrl: 'https://konomi.app/',
  name: {
    en: 'Sort Subtable Plugin',
    ja: 'サブテーブル並び替えプラグイン',
    zh: '子表排序插件',
    'zh-TW': '子表排序外掛程式',
    es: 'Complemento de ordenación de subtablas',
    'pt-BR': 'Plugin de ordenação de subtabela',
    th: 'ปลั๊กอินจัดเรียงตารางย่อย',
    ms: 'Pemalam Susun Subtable',
  },
  description: {
    en: 'Add a button to sort the rows of the subtable based on a specific column.',
    ja: 'サブテーブルの行を特定の列を基準にソートできるボタンを追加します。',
    zh: '在子表中添加一个按钮，根据特定列对行进行排序。',
    'zh-TW': '在子表中添加一個按鈕，根據特定列對行進行排序。',
    es: 'Agrega un botón para ordenar las filas de la subtabla según una columna específica.',
    'pt-BR':
      'Adiciona um botão para classificar as linhas da subtabela com base em uma coluna específica.',
    th: 'เพิ่มปุ่มเพื่อจัดเรียงแถวของตารางย่อยตามคอลัมน์เฉพาะ',
    ms: 'Tambah butang untuk menyusun baris subtable berdasarkan lajur tertentu.',
  },
});
