// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'bulk-status-action',
  port: 16814,
  version: '1.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Bulk Status Change Plugin',
    ja: 'ステータス一括変更プラグイン',
    zh: '批量更改状态插件',
    'zh-TW': '批次變更狀態外掛',
    es: 'Plugin de cambio de estado masivo',
    'pt-BR': 'Plugin de alteração de status em massa',
    th: 'ปลั๊กอินเปลี่ยนสถานะทีละมาก ๆ',
    ms: 'Pemalam Tukar Status Pukal',
  },
  description: {
    en: 'Run a process management action on all records filtered in a view at once.',
    ja: '一覧で絞り込んだレコードのプロセス管理のステータスを、アクションを選んでまとめて進められるプラグインです。',
    zh: '选择流程管理的操作，一次性推进列表中筛选出的记录的状态。',
    'zh-TW': '選擇流程管理的動作，一次推進清單中篩選出的記錄的狀態。',
    es: 'Ejecuta una acción de gestión de procesos en todos los registros filtrados en una vista a la vez.',
    'pt-BR':
      'Executa uma ação de gerenciamento de processos em todos os registros filtrados em uma visualização de uma só vez.',
    th: 'เลือกการดำเนินการของการจัดการกระบวนการ แล้วเปลี่ยนสถานะของเรกคอร์ดที่กรองในมุมมองทั้งหมดในครั้งเดียว',
    ms: 'Jalankan tindakan pengurusan proses pada semua rekod yang ditapis dalam paparan sekali gus.',
  },
});
