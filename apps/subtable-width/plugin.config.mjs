// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'subtable-width',
  port: 56722,
  version: '2.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'Subtable Width Adjustment Plugin',
    ja: '一覧サブテーブル幅調整プラグイン',
    zh: '列表子表宽度调整插件',
    'zh-TW': '清單子表格欄寬調整外掛',
    es: 'Complemento de ajuste de ancho de subtablas',
    'pt-BR': 'Plugin de ajuste de largura de subtabela',
    th: 'ปลั๊กอินปรับความกว้างตารางย่อย',
    ms: 'Pemalam Pelarasan Lebar Subtable',
  },
  description: {
    en: 'Adjust visible columns and column widths of subtables on record list views.',
    ja: '通常では変更できないサブテーブルの表示項目や幅を調整できます。',
    zh: '可调整记录列表视图中无法常规修改的子表显示项目和列宽。',
    'zh-TW': '可在記錄清單中調整子表格的顯示欄位與欄寬。',
    es: 'Ajusta las columnas visibles y sus anchos en subtablas dentro de la vista de lista de registros.',
    'pt-BR':
      'Ajusta as colunas visíveis e a largura das colunas de subtabelas na visualização de lista de registros.',
    th: 'ปรับคอลัมน์ที่แสดงและความกว้างของคอลัมน์ในตารางย่อยบนหน้ารายการระเบียน',
    ms: 'Laraskan lajur yang dipaparkan dan lebar lajur subtable pada paparan senarai rekod.',
  },
});
