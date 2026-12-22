import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.embeddingMode.title': 'ボタンの場所',
    'config.form.embeddingMode.description':
      'ボタンを埋め込む場所を選択します。「ヘッダー」を選択するとレコードのヘッダーに、「スペース」を選択すると指定したスペースにボタンが表示されます。',
    'config.form.embeddingMode.header': 'ヘッダー',
    'config.form.embeddingMode.space': 'スペース',
    'config.form.spaceId.title': 'スペースの設定',
    'config.form.spaceId.description': 'ボタンを埋め込むスペースのスペースIDを指定してください。',
    'config.form.spaceId.label': '対象スペースID',
    'config.form.buttonLabel.title': 'ボタンのラベル',
    'config.form.buttonLabel.description': 'ボタンに表示するテキストを入力してください。',
    'config.form.buttonLabel.label': 'ボタンのテキスト',
    'config.form.copyTargetFields.title': 'コピー設定',
    'config.form.copyTargetFields.description':
      'ボタンを押した際に、どのフィールドをコピーするかを設定します。',
    'config.form.copyTargetFields.src': 'コピー元のフィールド',
    'config.form.copyTargetFields.dst': 'コピー先のフィールド',
    'config.form.copyTargetFields.add': 'フィールドを追加する',
    'config.form.copyTargetFields.delete': 'この設定を削除する',
  },
  en: {
    'config.form.embeddingMode.title': 'Button Placement',
    'config.form.embeddingMode.description':
      'Choose where to display the copy button. "Header" places it in the record header menu, while "Space" places it inside the specified space field.',
    'config.form.embeddingMode.header': 'Header',
    'config.form.embeddingMode.space': 'Space',
    'config.form.spaceId.title': 'Space Field',
    'config.form.spaceId.description':
      'Select the space element ID where the button will be placed.',
    'config.form.spaceId.label': 'Space element ID',
    'config.form.buttonLabel.title': 'Button Label',
    'config.form.buttonLabel.description': 'Enter the label text displayed on the button.',
    'config.form.buttonLabel.label': 'Button label',
    'config.form.copyTargetFields.title': 'Copy Field Mappings',
    'config.form.copyTargetFields.description':
      'Configure source and destination fields copied when the button is clicked.',
    'config.form.copyTargetFields.src': 'Source field',
    'config.form.copyTargetFields.dst': 'Destination field',
    'config.form.copyTargetFields.add': 'Add field mapping',
    'config.form.copyTargetFields.delete': 'Delete field mapping',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
