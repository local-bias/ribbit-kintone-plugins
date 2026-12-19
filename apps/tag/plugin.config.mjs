// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'tag',
  port: 5821,
  version: '2.2.0',
  includeNotoSansFont: true,
  name: {
    en: 'Tagging Plugin',
    ja: 'タグ付けプラグイン',
    zh: '标签插件',
    'zh-TW': '標籤外掛',
    es: 'Plugin de Etiquetas',
    'pt-BR': 'Plugin de Marcação',
    th: 'ปลั๊กอินแท็ก',
  },
  description: {
    en: 'Add a field that allows multiple registrations of arbitrary strings as tags. By using this plugin, it is possible to standardize the delimiter for tags.',
    ja: '任意の文字列をタグとして複数登録することのできるフィールドを追加します。このプラグインを使用することで、タグの区切りを統一化することが可能です。',
    zh: '添加一个字段，允许将任意字符串作为标签进行多次注册。通过使用此插件，可以统一标签的分隔符。',
    'zh-TW':
      '新增可將任意文字登錄為多個標籤的欄位。使用本外掛可統一標籤的分隔方式。點擊標籤後，即可篩選出包含相同標籤的記錄。',
    es: 'Agregar un campo que permita múltiples registros de cadenas arbitrarias como etiquetas. Al usar este complemento, es posible estandarizar el delimitador de las etiquetas。',
    'pt-BR':
      'Adicionar um campo que permite múltiplas inscrições de strings arbitrárias como tags. Ao usar este plugin, é possível padronizar o delimitador para tags。',
    th: 'เพิ่มฟิลด์ที่อนุญาตให้ลงทะเบียนสตริงตามอำเภอใจหลายรายการเป็นแท็ก โดยการใช้ปลั๊กอินนี้สามารถทำให้ตัวแบ่งแท็กเป็นมาตรฐานเดียวกันได้',
  },
});
