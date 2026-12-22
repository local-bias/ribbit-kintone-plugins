// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'slack-notify',
  port: 16816,
  version: '1.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Slack Notification Plugin',
    ja: 'Slack通知プラグイン',
    zh: 'Slack通知插件',
    'zh-TW': 'Slack通知外掛',
    es: 'Plugin de notificaciones de Slack',
    'pt-BR': 'Plugin de notificações do Slack',
    th: 'ปลั๊กอินแจ้งเตือน Slack',
    ms: 'Pemalam Pemberitahuan Slack',
  },
  description: {
    en: 'Post to a Slack channel when records are added, edited or change status, only when they match your conditions.',
    ja: 'レコードの追加・編集やステータスの変更を、条件に合うときだけSlackのチャンネルへ通知するプラグインです。',
    zh: '在记录被添加、编辑或状态变更且符合条件时，向Slack频道发送通知。',
    'zh-TW': '在記錄被新增、編輯或狀態變更且符合條件時，向Slack頻道發送通知。',
    es: 'Publica en un canal de Slack cuando se agregan o editan registros o cambia su estado, solo si cumplen tus condiciones.',
    'pt-BR':
      'Publica em um canal do Slack quando registros são adicionados, editados ou mudam de status, apenas se atenderem às condições.',
    th: 'โพสต์ไปยังช่อง Slack เมื่อมีการเพิ่ม แก้ไข หรือเปลี่ยนสถานะเรกคอร์ดที่ตรงตามเงื่อนไข',
    ms: 'Hantar ke saluran Slack apabila rekod ditambah, disunting atau bertukar status, hanya jika memenuhi syarat.',
  },
});
