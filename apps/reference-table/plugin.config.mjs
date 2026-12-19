// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'reference-table',
  port: 8624,
  version: '1.7.0',
  includeNotoSansFont: true,
  name: {
    en: 'Reference Table Plugin',
    ja: '拡張関連レコードプラグイン',
    zh: '关联记录扩展插件',
    'zh-TW': '進階關聯記錄外掛',
    es: 'Plugin de extensión de tabla de referencia',
    'pt-BR': 'Plugin de extensão de tabela de referência',
    th: 'ปลั๊กอินขยายตารางอ้างอิง',
  },
  description: {
    en: 'Replaces and enhances related records with a searchable table, optional subtable expansion, and field aggregation.',
    ja: '既存の関連レコードフィールドを置き換え、検索・絞り込み・集計・任意のサブテーブル展開で関連レコード一覧を拡張するプラグインです。',
    zh: '用可搜索、可筛选、可汇总且可选展开子表的表格替代并增强关联记录。',
    'zh-TW':
      '本外掛將 Kintone 標準的關聯記錄清單，強化為支援搜尋、篩選、彙總與子表格展開的表格。除了關聯應用程式的記錄之外，連子表格的資料列也能在同一畫面確認，可快速掌握父記錄底下的明細與實績。',
    es: 'Sustituye y amplía los registros relacionados con búsqueda, filtros, agregaciones y subtables opcionales.',
    'pt-BR':
      'Substitui e amplia registros relacionados com busca, filtros, agregações e subtabelas opcionais.',
    th: 'แทนที่และขยายรายการระเบียนที่เกี่ยวข้องด้วยตารางที่ค้นหา กรอง สรุปค่า และขยายตารางย่อยได้ตามต้องการ',
  },
});
