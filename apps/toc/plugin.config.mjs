// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'toc',
  port: 57590,
  version: '2.0.0',
  homepageUrl: 'https://konomi.app/',
  name: {
    en: 'Table of Contents Plugin',
    ja: '目次プラグイン',
    zh: '目录插件',
    'zh-TW': '目錄外掛程式',
    es: 'Plugin de tabla de contenidos',
    'pt-BR': 'Plugin de tabela de conteúdos',
    th: 'ปลั๊กอินสารบัญ',
  },
  description: {
    en: 'Add a table of contents to the record editing screen and enable scrolling to any section.',
    ja: 'レコード編集画面に目次を追加し、任意のセクションへスクロールできるようにします',
    zh: '在记录编辑界面添加目录，并实现可以滚动到任意部分。',
    'zh-TW': '在記錄編輯畫面添加目錄，並實現可以捲動到任意部分。',
    es: 'Agrega una tabla de contenidos a la pantalla de edición de registros y permite desplazarse a cualquier sección.',
    'pt-BR':
      'Adiciona uma tabela de conteúdos ao ecrã de edição de registos e permite deslocar-se para qualquer secção.',
    th: 'เพิ่มสารบัญลงในหน้าจอแก้ไขระเบียนและเปิดใช้งานการเลื่อนไปยังส่วนใดก็ได้',
  },
});
