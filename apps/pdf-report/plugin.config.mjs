// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'pdf-report',
  port: 16810,
  version: '1.1.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'PDF Report Plugin',
    ja: '帳票PDF出力プラグイン',
    zh: '报表PDF导出插件',
    'zh-TW': '報表PDF匯出外掛',
    es: 'Plugin de informes PDF',
    'pt-BR': 'Plugin de relatórios PDF',
    th: 'ปลั๊กอินส่งออกรายงาน PDF',
    ms: 'Pemalam Laporan PDF',
  },
  description: {
    en: 'Generate PDF reports directly in the browser with bulk ZIP/merged PDF export and AI-assisted field mapping.',
    ja: 'kintoneのレコードからクライアント完結で帳票PDFを出力し、複数レコードのZIP一括出力やAIマッピング補助を行うプラグインです。',
    zh: '直接在浏览器中从kintone记录生成报表PDF，支持多条记录批量ZIP/合并PDF导出和AI字段映射辅助。',
    'zh-TW':
      '直接在瀏覽器中從kintone記錄產生報表PDF，支援多筆記錄批次ZIP/合併PDF匯出與AI欄位對應輔助。',
    es: 'Genera informes PDF directamente en el navegador con exportación masiva en ZIP o PDF combinado y mapeo asistido por IA.',
    'pt-BR':
      'Gere relatórios PDF diretamente no navegador com exportação em lote em ZIP ou PDF mesclado e mapeamento assistido por IA.',
    th: 'สร้างรายงาน PDF บนเบราว์เซอร์โดยตรง รองรับการส่งออกหลายรายการเป็น ZIP หรือ PDF รวม และช่วยจับคู่ฟิลด์ด้วย AI',
    ms: 'Jana laporan PDF terus dalam pelayar dengan eksport pukal ZIP atau PDF gabungan serta pemetaan medan berbantu AI.',
  },
});
