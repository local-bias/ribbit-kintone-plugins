import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.src.title': '計算対象とする日付フィールド',
    'config.form.src.description':
      '年齢を計算する対象となる日付フィールドを選択してください。選択できるのは「日付」フィールドと「日時」フィールドのみです。',
    'config.form.src.label': '日付フィールド',
    'config.form.dst.title': '年齢を反映するフィールド',
    'config.form.dst.description':
      '日付フィールドをもとに計算した年齢を反映するフィールドを選択してください。選択できるのは「文字列1行」、「数値」、「文字列複数行」、「リッチテキスト」のみです。',
    'config.form.dst.label': '年齢フィールド',
    'config.form.updateOnSave.title': '更新設定',
    'config.form.updateOnSave.description':
      'レコードを保存する度に、年齢を自動的に更新するかどうかを設定します。設定が無効の場合、年齢は対象フィールドが空のときのみ更新されます。',
    'config.form.updateOnSave.label': 'レコードを保存する度に年齢を更新する',
  },
  en: {
    'config.form.src.title': 'Source Date Field',
    'config.form.src.description':
      'Select the date field used to calculate age. Only Date and Date and Time fields are supported.',
    'config.form.src.label': 'Date field',
    'config.form.dst.title': 'Destination Age Field',
    'config.form.dst.description':
      'Select the field where the calculated age will be stored. Single-line text, Number, Multi-line text, and Rich text fields are supported.',
    'config.form.dst.label': 'Age field',
    'config.form.updateOnSave.title': 'Update Timing',
    'config.form.updateOnSave.description':
      'Choose whether to recalculate and overwrite the age every time a record is saved. When disabled, age is only calculated when the destination field is empty.',
    'config.form.updateOnSave.label': 'Update age every time a record is saved',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
