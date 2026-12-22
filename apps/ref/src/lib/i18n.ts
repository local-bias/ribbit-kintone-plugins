import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.spaceId.title': '設置するスペース',
    'config.form.spaceId.description': '関連フィールドを表示するスペースの要素IDを選択します。',
    'config.form.spaceId.label': 'スペースID',
    'config.form.referenceApp.title': '参照アプリ',
    'config.form.referenceApp.description': 'フィールドを参照する別のアプリを選択します。',
    'config.form.referenceApp.label': '参照アプリ',
    'config.form.referenceField.title': '参照フィールド',
    'config.form.referenceField.description':
      '参照アプリから詳細画面に表示するフィールドを選択します。',
    'config.form.referenceField.label': '参照フィールド',
    'config.form.relation.title': '紐づけ設定',
    'config.form.relation.description':
      '参照先アプリとこのアプリを1対1で紐づけるキーフィールドを選択します。',
    'config.form.relation.referenceKeyField': '参照先のキーフィールド',
    'config.form.relation.keyField': 'このアプリのキーフィールド',
    'desktop.tooltip.default': 'このフィールドは別アプリを直接参照しています',
    'desktop.tooltip.withApp': 'このフィールドは「{0}」を直接参照しています',
    'desktop.unsupported': '非対応のフィールドタイプです。({0})',
  },
  en: {
    'config.form.spaceId.title': 'Target Space',
    'config.form.spaceId.description':
      'Select the space element ID where the related field will be displayed.',
    'config.form.spaceId.label': 'Space element ID',
    'config.form.referenceApp.title': 'Reference App',
    'config.form.referenceApp.description': 'Select the external app to fetch the field from.',
    'config.form.referenceApp.label': 'Reference app',
    'config.form.referenceField.title': 'Reference Field',
    'config.form.referenceField.description':
      'Select the field from the reference app to display on this record.',
    'config.form.referenceField.label': 'Reference field',
    'config.form.relation.title': 'Key Field Mapping',
    'config.form.relation.description':
      'Select the key fields that link the reference app and the current app one-to-one.',
    'config.form.relation.referenceKeyField': 'Reference app key field',
    'config.form.relation.keyField': 'Current app key field',
    'desktop.tooltip.default': 'This field directly references another app',
    'desktop.tooltip.withApp': 'This field directly references "{0}"',
    'desktop.unsupported': 'Unsupported field type ({0})',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
