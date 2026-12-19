// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'editable',
  port: 5500,
  version: '2.1.0',
  includeNotoSansFont: true,
  homepageLocales: ['ja', 'en', 'zh', 'zh-TW', 'es', 'pt-BR', 'th'],
  name: {
    en: 'Field Dynamic Input Control Plugin',
    ja: '条件付き入力可否制御プラグイン',
    zh: '字段动态输入控制插件',
    'zh-TW': '條件式輸入控制外掛',
    es: 'Plugin de control dinámico de entrada de campo',
    'pt-BR': 'Plugin de controle dinâmico de entrada de campo',
    th: 'ปลั๊กอินควบคุมการป้อนข้อมูลแบบไดนามิกของฟิลด์',
  },
  description: {
    en: 'Depending on the state of a field, it controls the ability to input other fields.',
    ja: 'フィールドの状態に応じて、他のフィールドの入力可否を制御します。',
    zh: '根据字段的状态，它控制其他字段的输入能力。',
    'zh-TW':
      '可依欄位狀態動態控制其他欄位能否輸入，例如「只有當欄位 A 為某個值時，欄位 B 才無法輸入」。',
    es: 'Dependiendo del estado de un campo, controla la capacidad de entrada de otros campos.',
    'pt-BR':
      'Dependendo do estado de um campo, ele controla a capacidade de entrada de outros campos.',
    th: 'ขึ้นอยู่กับสถานะของฟิลด์ จะควบคุมความสามารถในการป้อนข้อมูลฟิลด์อื่น ๆ',
  },
});
