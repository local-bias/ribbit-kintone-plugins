import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.subtable.title': '対象のサブテーブル',
    'config.form.subtable.description':
      '一覧画面で列の表示・幅を調整するサブテーブルを選択してください。',
    'config.form.subtable.label': '対象のサブテーブル',
    'config.form.fields.title': 'サブテーブル内のフィールド幅設定',
    'config.form.fields.description':
      '各フィールドの表示幅（px）を設定します。幅を 0 に設定すると、一覧画面でその列を非表示にします。',
    'config.form.fields.fieldLabel': 'サブテーブルの項目',
    'config.form.fields.widthLabel': 'フィールドの幅（0で非表示）',
    'config.form.fields.widthNumberLabel': '幅',
    'config.form.fields.hiddenBadge': '非表示 (0px)',
    'config.form.fields.add': '行を追加する',
    'config.form.fields.delete': 'この項目を削除する',
    'config.form.fields.selectSubtableFirst': '先に対象のサブテーブルを選択してください。',
  },
  en: {
    'config.form.subtable.title': 'Target Subtable',
    'config.form.subtable.description':
      'Select the subtable whose column visibility and widths you want to customize in list views.',
    'config.form.subtable.label': 'Target subtable',
    'config.form.fields.title': 'Subtable Column Widths',
    'config.form.fields.description':
      'Configure the width (px) for each subtable column. Setting width to 0 hides the column on list views.',
    'config.form.fields.fieldLabel': 'Subtable field',
    'config.form.fields.widthLabel': 'Column width (0 to hide)',
    'config.form.fields.widthNumberLabel': 'Width',
    'config.form.fields.hiddenBadge': 'Hidden (0px)',
    'config.form.fields.add': 'Add column setting',
    'config.form.fields.delete': 'Delete column setting',
    'config.form.fields.selectSubtableFirst': 'Select a target subtable first.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
