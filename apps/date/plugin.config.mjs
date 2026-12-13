// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'date',
  port: 9365,
  version: '2.0.0',
  includeNotoSansFont: true,
  name: {
    en: 'Date Control Plugin',
    ja: '日付制御プラグイン',
    zh: '日期控制插件',
    'zh-TW': '日期運算外掛',
    es: 'Plugin de Control de Fecha',
    'pt-BR': 'Plugin de Controle de Data',
    th: 'ปลั๊กอินควบคุมวันที่',
  },
  description: {
    en: 'Perform addition or subtraction from the current date or a specific date field and set the result to another field.',
    ja: '現在の日付、もしくは特定の日付フィールドから、加算・減算を行い、結果を別のフィールドに設定します。',
    zh: '从当前日期或特定日期字段执行加法或减法，并将结果设置到另一个字段。',
    'zh-TW':
      '以目前日期或指定的日期欄位為基準進行加減運算，並將結果寫入其他欄位。可實現標準功能無法達成的複雜日期控制。',
    es: 'Realiza una suma o resta de la fecha actual o de un campo de fecha específico y establece el resultado en otro campo.',
    'pt-BR':
      'Realiza adição ou subtração da data atual ou de um campo de data específico e define o resultado em outro campo.',
    th: 'ทำการบวกหรือลบจากวันที่ปัจจุบันหรือฟิลด์วันที่เฉพาะและตั้งค่าผลลัพธ์ไปยังฟิลด์อื่น',
  },
});
