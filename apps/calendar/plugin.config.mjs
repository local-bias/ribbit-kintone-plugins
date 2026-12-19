// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'calendar',
  port: 8487,
  version: '1.8.0',
  includeNotoSansFont: true,
  name: {
    en: 'calendar plugin',
    ja: 'カレンダープラグイン',
    zh: '日历插件',
    'zh-TW': '行事曆外掛',
    es: 'plugin de calendario',
    'pt-BR': 'plugin de calendário',
    th: 'ปลั๊กอินปฏิทิน',
  },
  description: {
    en: 'A calendar plugin that can be used as a scheduler using the open source library fullcalendar',
    ja: 'オープンソースライブラリであるfullcalendarを使用し、スケジューラーとして利用できるカレンダーを実装します',
    zh: '使用开源库fullcalendar，实现可用作调度程序的日历',
    'zh-TW':
      '以類似 Google 日曆的設計，實作可直覺登錄行程的行事曆。清單支援月、週、日檢視，也可登錄整日行程。',
    es: 'Un plugin de calendario que se puede utilizar como programador utilizando la biblioteca de código abierto fullcalendar',
    'pt-BR':
      'Um plugin de calendário que pode ser usado como um agendador usando a biblioteca de código aberto fullcalendar',
    th: 'ปลั๊กอินปฏิทินที่สามารถใช้เป็นตัวจัดกำหนดการโดยใช้ไลบรารีโอเพนซอร์ส fullcalendar',
  },
});
