// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'xlsx',
  port: 28304,
  version: '1.10.0',
  includeNotoSansFont: true,
  name: {
    en: 'Excel Export Plugin',
    ja: 'Excel出力プラグイン',
    zh: 'Excel导出插件',
    'zh-TW': 'Excel 匯出外掛',
    es: 'Complemento de exportación de Excel',
    'pt-BR': 'Plugin de Exportação do Excel',
    th: 'ปลั๊กอินส่งออก Excel',
  },
  description: {
    en: 'By adding this plugin to your app, you can export the information from a list in xlsx format.',
    ja: 'アプリに追加することで、一覧の情報をそのままxlsx形式で出力できます。',
    zh: '将此插件添加到您的应用程序中，您可以将列表中的信息导出为xlsx格式。',
    'zh-TW':
      '在清單畫面加入可匯出 xlsx 格式檔案的按鈕的外掛。請注意，本外掛並非用來取代標準的 CSV 匯出功能。',
    es: 'Al agregar este complemento a su aplicación, puede exportar la información de una lista en formato xlsx.',
    'pt-BR':
      'Ao adicionar este plugin ao seu aplicativo, você pode exportar as informações de uma lista em formato xlsx.',
    th: 'โดยการเพิ่มปลั๊กอินนี้ลงในแอปของคุณ คุณสามารถส่งออกข้อมูลจากรายการในรูปแบบ xlsx ได้',
  },
});
