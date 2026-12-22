// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'chatwork-notify',
  port: 16815,
  version: '1.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Chatwork Notification Plugin',
    ja: 'Chatwork通知プラグイン',
    zh: 'Chatwork通知插件',
    'zh-TW': 'Chatwork通知外掛',
    es: 'Plugin de notificaciones de Chatwork',
    'pt-BR': 'Plugin de notificações do Chatwork',
    th: 'ปลั๊กอินแจ้งเตือน Chatwork',
    ms: 'Pemalam Pemberitahuan Chatwork',
  },
  description: {
    en: 'Post to a Chatwork room when records are added, edited or change status, only when they match your conditions.',
    ja: 'レコードの追加・編集やステータスの変更を、条件に合うときだけChatworkのルームへ通知するプラグインです。',
    zh: '在记录被添加、编辑或状态变更且符合条件时，向Chatwork聊天室发送通知。',
    'zh-TW': '在記錄被新增、編輯或狀態變更且符合條件時，向Chatwork聊天室發送通知。',
    es: 'Publica en una sala de Chatwork cuando se agregan o editan registros o cambia su estado, solo si cumplen tus condiciones.',
    'pt-BR':
      'Publica em uma sala do Chatwork quando registros são adicionados, editados ou mudam de status, apenas se atenderem às condições.',
    th: 'โพสต์ไปยังห้อง Chatwork เมื่อมีการเพิ่ม แก้ไข หรือเปลี่ยนสถานะเรกคอร์ดที่ตรงตามเงื่อนไข',
    ms: 'Hantar ke bilik Chatwork apabila rekod ditambah, disunting atau bertukar status, hanya jika memenuhi syarat.',
  },
});
