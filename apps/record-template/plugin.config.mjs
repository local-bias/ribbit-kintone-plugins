// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'record-template',
  port: 16811,
  version: '1.0.0',
  includeMobile: true,
  includeNotoSansFont: true,
  name: {
    en: 'Record Template Plugin',
    ja: 'レコードテンプレートプラグイン',
    zh: '记录模板插件',
    'zh-TW': '記錄範本外掛',
    es: 'Plugin de plantillas de registros',
    'pt-BR': 'Plugin de modelos de registro',
    th: 'ปลั๊กอินเทมเพลตเรกคอร์ด',
    ms: 'Pemalam Templat Rekod',
  },
  description: {
    en: 'Save and apply field value templates stored in another app. Supports full or selected field scopes, space field buttons, and creating new records from templates.',
    ja: '別アプリに保存したテンプレートから複数フィールドの初期値を適用・保存できるプラグインです。全フィールド・特定フィールドの制御、スペースボタン呼び出し、一覧からのテンプレート新規作成に対応します。',
    zh: '保存并应用存储在其他应用中的字段值模板，支持全部或指定字段范围、空白栏按钮调用以及从模板新建记录。',
    'zh-TW':
      '儲存並套用儲存在其他應用程式中的欄位值範本，支援全部或指定欄位範圍、空白欄按鈕呼叫以及從範本建立新記錄。',
    es: 'Guarda y aplica plantillas de valores de campos almacenadas en otra aplicación. Admite todos los campos o campos específicos, botones en espacios y creación de registros desde plantillas.',
    'pt-BR':
      'Salve e aplique modelos de valores de campos armazenados em outro aplicativo. Suporta todos os campos ou campos específicos, botões em espaços e criação de registros a partir de modelos.',
    th: 'บันทึกและใช้เทมเพลตค่าฟิลด์ที่เก็บไว้ในแอปอื่น รองรับทั้งทุกฟิลด์และเฉพาะฟิลด์ที่เลือก ปุ่มในฟิลด์พื้นที่ว่าง และการสร้างเรกคอร์ดใหม่จากเทมเพลต',
    ms: 'Simpan dan gunakan templat nilai medan yang disimpan dalam aplikasi lain. Menyokong semua medan atau medan terpilih, butang medan ruang dan penciptaan rekod baharu daripada templat.',
  },
});
