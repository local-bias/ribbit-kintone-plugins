// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'if',
  port: 5832,
  version: '0.1.0',
  includeNotoSansFont: true,
  name: {
    en: 'if',
    ja: 'if',
    zh: 'if',
    'zh-TW': 'if',
    es: 'Proceso de ramificación condicional',
    'pt-BR': 'Processo de ramificação condicional',
    th: 'การประมวลผลแบบมีเงื่อนไข',
  },
  description: {
    en: 'Automatically fills field values and adds or removes table rows based on conditions.',
    ja: '条件に応じてフィールドへの自動入力やテーブルの行追加・行削除を行います。',
    zh: '根据条件自动填充字段值并添加或删除表格行。',
    'zh-TW': '根據條件自動填入欄位值並新增或刪除表格列。',
    es: 'Rellena campos y agrega o elimina filas de tabla según condiciones.',
    'pt-BR': 'Preenche campos e adiciona ou remove linhas de tabela com base em condições.',
    th: 'กรอกค่าฟิลด์และเพิ่มหรือลบแถวตารางตามเงื่อนไขโดยอัตโนมัติ',
  },
});
