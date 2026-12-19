// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'theme',
  port: 8241,
  version: '2.1.0',
  includeNotoSansFont: true,
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'Real-time Theme Change Plugin',
    ja: 'リアルタイムテーマ変更プラグイン',
    zh: '实时主题更改插件',
    'zh-TW': '即時主題切換外掛',
    es: 'Plugin de cambio de tema en tiempo real',
    'pt-BR': 'Plugin de mudança de tema em tempo real',
    th: 'ปลั๊กอินเปลี่ยนธีมแบบเรียลไทม์',
  },
  description: {
    en: 'A plugin that allows you to change themes in real-time for a theme that requires checking while saving the settings of each app.',
    ja: '都度アプリの設定を保存しながら確認しなければならないテーマを、リアルタイムに変更できるようにするプラグインです。',
    zh: '一个插件，可以实时更改需要在保存每个应用程序的设置时进行检查的主题。',
    'zh-TW': '可直接從應用程式的記錄清單切換自訂主題的外掛。',
    es: 'Un plugin que permite cambiar temas en tiempo real para un tema que requiere verificar mientras se guardan los ajustes de cada aplicación.',
    'pt-BR':
      'Um plugin que permite alterar temas em tempo real para um tema que requer verificação enquanto salva as configurações de cada aplicativo.',
    th: 'ปลั๊กอินที่ช่วยให้คุณเปลี่ยนธีมแบบเรียลไทม์สำหรับธีมที่ต้องตรวจสอบในขณะที่บันทึกการตั้งค่าของแต่ละแอป',
  },
});
