// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'auto-draft',
  port: 16804,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Auto Draft Saver Plugin',
    ja: '自動下書き保存プラグイン',
    zh: '自动草稿保存插件',
    'zh-TW': '自動草稿儲存外掛',
    es: 'Plugin de Guardado Automático de Borradores',
    'pt-BR': 'Plugin de Salvamento Automático de Rascunhos',
    th: 'ปลั๊กอินบันทึกฉบับร่างอัตโนมัติ',
    ms: 'Plugin Simpan Draf Automatik',
  },
  description: {
    en: 'Automatically saves record drafts to IndexedDB and restores them after tab crashes or session expiration.',
    ja: '入力途中のレコードをブラウザ（IndexedDB）に自動保存し、タブ終了やセッション切れ時にも復元できるプラグインです。',
    zh: '将编辑中的记录自动保存到浏览器（IndexedDB），即使标签页崩溃或会话过期也可恢复。',
    'zh-TW':
      '將編輯中的記錄定期自動儲存至瀏覽器（IndexedDB），即使分頁關閉或工作階段過期，也能先檢視差異並安全還原的外掛。',
    es: 'Guarda automáticamente los borradores de registros en IndexedDB y permite restaurarlos tras cierres de pestaña o expiración de sesión.',
    'pt-BR':
      'Salva automaticamente rascunhos de registros no IndexedDB e os restaura após fechamento de aba ou expiração de sessão.',
    th: 'บันทึกฉบับร่างของระเบียนลงใน IndexedDB โดยอัตโนมัติ และกู้คืนได้เมื่อแท็บปิดหรือเซสชันหมดอายุ',
    ms: 'Menyimpan draf rekod secara automatik ke IndexedDB dan memulihkannya selepas tab tertutup atau sesi tamat tempoh.',
  },
});
