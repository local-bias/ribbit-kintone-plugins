// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'auto-numbering',
  port: 16818,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Sequential Numbering Plugin',
    ja: '連番の自動採番プラグイン',
    zh: '自动连续编号插件',
    'zh-TW': '自動連號編號外掛',
    es: 'Plugin de numeración secuencial automática',
    'pt-BR': 'Plugin de numeração sequencial automática',
    th: 'ปลั๊กอินออกเลขลำดับอัตโนมัติ',
    ms: 'Pemalam Penomboran Jujukan Automatik',
  },
  description: {
    en: 'Automatically assigns sequential numbers like INV-2026-0001 when records are saved, restarting from 1 each year, fiscal year, month, or day.',
    ja: '「INV-2026-0001」のような、年・年度・月・日ごとに1から振り直せる連番を、レコードの保存時に自動で付けます。',
    zh: '在保存记录时自动分配如「INV-2026-0001」格式的连续编号，支持按年、财年、月或日从1重新编号。',
    'zh-TW':
      '在儲存記錄時自動賦予如「INV-2026-0001」格式的連號，支援依年、會計年度、月或日從 1 重新編號。',
    es: 'Asigna automáticamente números secuenciales como INV-2026-0001 al guardar registros, con reinicio desde 1 por año, año fiscal, mes o día.',
    'pt-BR':
      'Atribui automaticamente números sequenciais como INV-2026-0001 ao salvar registros, reiniciando a partir de 1 a cada ano, ano fiscal, mês ou dia.',
    th: 'กำหนดเลขลำดับอัตโนมัติ เช่น INV-2026-0001 เมื่อบันทึกระเบียน พร้อมรีเซ็ตเริ่มจาก 1 ได้ตามปี ปีงบประมาณ เดือน หรือวัน',
    ms: 'Memberikan nombor jujukan automatik seperti INV-2026-0001 apabila rekod disimpan, dengan tetapan semula dari 1 setiap tahun, tahun fiskal, bulan atau hari.',
  },
});
