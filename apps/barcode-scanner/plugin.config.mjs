// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'barcode-scanner',
  port: 16817,
  version: '1.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'QR & Barcode Scanner Plugin',
    ja: 'QR・バーコード読み取りプラグイン',
    zh: '二维码・条形码扫描插件',
    'zh-TW': 'QR Code・條碼掃描外掛',
    es: 'Plugin de escáner de QR y códigos de barras',
    'pt-BR': 'Plugin de leitor de QR e código de barras',
    th: 'ปลั๊กอินสแกน QR โค้ดและบาร์โค้ด',
    ms: 'Pemalam Pengimbas QR & Kod Bar',
  },
  description: {
    en: 'Scan QR codes and barcodes with your phone or PC camera to fill in fields or find records by the scanned value.',
    ja: 'スマートフォンやPCのカメラでQRコード・バーコードを読み取り、フィールドに入力したり、読み取った値でレコードを探したりできます',
    zh: '使用手机或电脑摄像头扫描二维码和条形码，自动填入字段或按扫描值查找并打开匹配的记录。',
    'zh-TW': '使用手機或電腦相機掃描 QR Code 與條碼，自動填入欄位或依掃描值搜尋並開啟相符的記錄。',
    es: 'Escanea códigos QR y de barras con la cámara del teléfono o PC para rellenar campos o buscar y abrir registros coincidentes.',
    'pt-BR':
      'Escaneie códigos QR e de barras com a câmera do celular ou PC para preencher campos ou localizar e abrir registros correspondentes.',
    th: 'สแกน QR โค้ดและบาร์โค้ดด้วยกล้องสมาร์ทโฟนหรือพีซี เพื่อกรอกข้อมูลลงในฟิลด์หรือค้นหาและเปิดระเบียนที่ตรงกัน',
    ms: 'Imbas kod QR dan kod bar menggunakan kamera telefon atau PC untuk mengisi medan atau mencari dan membuka rekod yang sepadan.',
  },
});
