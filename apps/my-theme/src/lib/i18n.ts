import { commonUi, createTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.common.memo.title': '共通メモ',
    'config.common.memo.description': '全条件で共有するメモや管理用のラベルを入力します。',
    'config.common.memo.label': 'メモ',
    'config.common.memo.placeholder': '例: 全アプリ共通設定',
    'config.condition.memo.title': '設定メモ',
    'config.condition.memo.description': 'この条件を識別しやすい名前やメモを入力します。',
    'config.condition.memo.label': 'メモ',
    'config.condition.memo.placeholder': '例: 案件管理画面向け',
    'config.condition.fields.title': '対象フィールド',
    'config.condition.fields.description': '設定を適用するフィールドを選択します。',
    'config.condition.fields.label': '対象フィールド',
    'config.condition.fields.addTooltip': 'フィールドを追加する',
    'config.condition.fields.removeTooltip': 'このフィールドを削除する',
    'config.condition.sampleUI.title': 'サンプル UI 表示',
    'config.condition.sampleUI.description':
      'デスクトップ画面でサンプル UI を表示するかどうかを切り替えます。',
    'config.condition.sampleUI.label': 'サンプル UI を表示する',
  },
  en: {
    'config.common.memo.title': 'Common Memo',
    'config.common.memo.description':
      'Enter a shared memo or administrative label across all conditions.',
    'config.common.memo.label': 'Memo',
    'config.common.memo.placeholder': 'e.g. Shared setting',
    'config.condition.memo.title': 'Condition Memo',
    'config.condition.memo.description': 'Enter a name or memo to identify this condition.',
    'config.condition.memo.label': 'Memo',
    'config.condition.memo.placeholder': 'e.g. For deal view',
    'config.condition.fields.title': 'Target Fields',
    'config.condition.fields.description': 'Select the fields to which this condition applies.',
    'config.condition.fields.label': 'Target Field',
    'config.condition.fields.addTooltip': 'Add field',
    'config.condition.fields.removeTooltip': 'Remove this field',
    'config.condition.sampleUI.title': 'Sample UI Display',
    'config.condition.sampleUI.description':
      'Toggle whether to display the sample UI on the desktop screen.',
    'config.condition.sampleUI.label': 'Show sample UI',
  },
  es: {},
  zh: {},
  'zh-TW': {},
} as const);

export const t = createTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
