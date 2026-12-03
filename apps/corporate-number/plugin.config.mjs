// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'corporate-number',
  port: 16805,
  version: '1.0.0',
  includeMobile: false,
  includeNotoSansFont: true,
  name: {
    en: 'Corporate & Invoice Number Autofill Plugin',
    ja: '法人番号・インボイス自動入力プラグイン',
    zh: '法人编号・发票编号自动填充插件',
    'zh-TW': '法人編號・發票編號自動填入外掛',
    es: 'Plugin de autocompletado de número corporativo y factura',
    'pt-BR': 'Plugin de preenchimento automático de número corporativo e fatura',
    th: 'ปลั๊กอินกรอกข้อมูลอัตโนมัติจากหมายเลขนิติบุคคลและใบกำกับภาษี',
    ms: 'Pemalam Autoisi Nombor Korporat & Invois',
  },
  description: {
    en: 'Automatically fills company details, addresses, and Japanese invoice registration status from corporate or invoice numbers using NTA Web-APIs.',
    ja: '国税庁の法人番号・インボイスWeb-APIと連携し、法人番号や適格請求書発行事業者登録番号から企業情報・住所・インボイス登録状況を自動入力するプラグインです。',
    zh: '与日本国税厅法人编号及发票Web-API联动，根据法人编号或适格发票发行事业者注册号自动填入企业信息、地址和发票注册状态的插件。',
    'zh-TW':
      '與日本國稅廳法人編號及發票Web-API連動，根據法人編號或適格發票發行事業者註冊號自動填入企業資訊、地址與發票註冊狀態的外掛。',
    es: 'Rellena automáticamente datos de empresas, direcciones y estado de registro de facturas japonesas a partir de números corporativos o de factura usando las Web-API de la NTA.',
    'pt-BR':
      'Preenche automaticamente dados de empresas, endereços e status de registro de faturas japonesas a partir de números corporativos ou de fatura usando as Web-APIs da NTA.',
    th: 'กรอกข้อมูลบริษัท ที่อยู่ และสถานะการจดทะเบียนใบกำกับภาษีของญี่ปุ่นโดยอัตโนมัติจากหมายเลขนิติบุคคลหรือหมายเลขใบกำกับภาษีผ่าน NTA Web-API',
    ms: 'Mengisi maklumat syarikat, alamat, dan status pendaftaran invois Jepun secara automatik daripada nombor korporat atau invois menggunakan NTA Web-API.',
  },
});
