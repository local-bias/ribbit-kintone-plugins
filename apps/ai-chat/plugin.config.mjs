// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'chatgpt',
  port: 9152,
  version: '5.14.0',
  includeNotoSansFont: true,
  name: {
    en: 'AI Chat Plugin',
    ja: 'AIチャットプラグイン',
    zh: 'AI聊天插件',
    'zh-TW': 'AI 聊天外掛',
    es: 'Plugin de chat de IA',
    'pt-BR': 'Plugin de Chat de IA',
    th: 'ปลั๊กอินแชท AI',
  },
  description: {
    en: 'You can get answers from major LLMs. You can also record your questions as logs in the app.',
    ja: '主要なLLMから回答を得ることができます。質問した内容をログとしてアプリに記録することができます。',
    zh: '您可以从主要的LLM获取答案。您还可以将提问内容作为日志记录到应用中。',
    'zh-TW': '可在 Kintone 上使用 AI 聊天功能。提問內容可以記錄檔的形式保存至應用程式中。',
    es: 'Puede obtener respuestas de los principales LLM. También puede registrar las preguntas como registros en la aplicación.',
    'pt-BR':
      'Você pode obter respostas dos principais LLMs. Também pode registrar as perguntas como logs no aplicativo.',
    th: 'คุณสามารถรับคำตอบจาก LLM หลัก ๆ ได้ และสามารถบันทึกคำถามเป็นบันทึกในแอปได้',
  },
});
