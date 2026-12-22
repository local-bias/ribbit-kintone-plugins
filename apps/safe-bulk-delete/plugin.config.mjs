// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'safe-bulk-delete',
  port: 16813,
  version: '1.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Safe Bulk Delete Plugin',
    ja: '怖くないレコード一括削除プラグイン',
    zh: '安心批量删除记录插件',
    'zh-TW': '安心批次刪除記錄外掛',
    es: 'Plugin de eliminación masiva segura',
    'pt-BR': 'Plugin de exclusão em massa segura',
    th: 'ปลั๊กอินลบเรกคอร์ดจำนวนมากอย่างปลอดภัย',
    ms: 'Pemalam Padam Pukal Selamat',
  },
  description: {
    en: 'Bulk-delete the records filtered in a view after reviewing the count and saving a CSV backup first.',
    ja: '一覧で絞り込んだレコードを、件数の確認とCSVバックアップの保存を済ませてからまとめて削除できるプラグインです。',
    zh: '在确认件数并保存CSV备份后，批量删除列表中筛选出的记录。',
    'zh-TW': '在確認筆數並儲存CSV備份後，批次刪除清單中篩選出的記錄。',
    es: 'Elimina en bloque los registros filtrados en una vista, después de revisar el total y guardar una copia CSV.',
    'pt-BR':
      'Exclui em massa os registros filtrados em uma visualização, depois de conferir o total e salvar um backup em CSV.',
    th: 'ลบเรกคอร์ดที่กรองในมุมมองทีละมาก ๆ หลังจากตรวจสอบจำนวนและบันทึกไฟล์สำรอง CSV แล้ว',
    ms: 'Padam secara pukal rekod yang ditapis dalam paparan selepas menyemak jumlah dan menyimpan sandaran CSV.',
  },
});
