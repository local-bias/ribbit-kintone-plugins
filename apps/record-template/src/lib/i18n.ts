import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.sidebar.append': 'スペースボタンを追加',
    'config.sidebar.commonTab': '共通設定',
    'config.sidebar.defaultName': 'スペースボタン',
    'config.common.templateApp.title': 'テンプレート管理アプリ設定',
    'config.common.templateApp.description':
      'テンプレート情報を保存・読み出しする別アプリ（テンプレート管理アプリ）と対応フィールドを指定します。',
    'config.common.indexCreate.title': '一覧画面「テンプレートから新規作成」',
    'config.common.indexCreate.description':
      'レコード一覧画面のヘッダーにボタンを表示し、選択したテンプレートの初期値が入った状態で新規レコード作成画面を開きます。',
    'config.common.recordHeader.title': '作成・編集・詳細画面ヘッダー',
    'config.common.recordHeader.description':
      'レコード作成・編集・詳細画面のヘッダーにテンプレート適用／保存ボタンを表示したり、新規作成時の既定テンプレート自動適用を設定します。',
    'config.common.memo.title': '共通メモ',
    'config.common.memo.label': '共通メモ',
    'config.condition.basic.title': 'スペースボタン基本設定',
    'config.condition.basic.description':
      'フォームに配置したスペースフィールドへテンプレート適用／保存ボタンを表示します。',
    'config.condition.action.title': 'ボタン動作設定',
    'config.condition.action.description':
      'ボタン押下時にテンプレート選択ダイアログを開くか、指定テンプレートを即座に適用するか、現在の入力値をテンプレート保存するかを選択します。',
    'config.condition.scope.title': '対象フィールド・上書き制御',
    'config.condition.scope.description':
      'アプリのすべてのフィールドを対象にするか、特定のフィールドのみを制御するかを選択します。',
    'config.condition.memo.title': 'メモ',
    'config.condition.memo.label': '条件メモ',
  },
  en: {
    'config.sidebar.append': 'Add Space Button',
    'config.sidebar.commonTab': 'Common Settings',
    'config.sidebar.defaultName': 'Space Button',
    'config.common.templateApp.title': 'Template Storage App',
    'config.common.templateApp.description':
      'Select another kintone app used to store template records and map its fields.',
    'config.common.indexCreate.title': 'Create New Record from Template (List View)',
    'config.common.indexCreate.description':
      'Show a header button on the record list view to open the create form prefilled with a selected template.',
    'config.common.recordHeader.title': 'Record Header Actions',
    'config.common.recordHeader.description':
      'Show apply/save buttons in record headers and optionally auto-apply a default template when creating a new record.',
    'config.common.memo.title': 'Common Memo',
    'config.common.memo.label': 'Common memo',
    'config.condition.basic.title': 'Space Button Settings',
    'config.condition.basic.description':
      'Place a template apply or save button inside a Space field on the form.',
    'config.condition.action.title': 'Button Action',
    'config.condition.action.description':
      'Choose whether the button opens the template picker, directly applies one template, or saves the current values as a template.',
    'config.condition.scope.title': 'Field Scope & Overwrite Behavior',
    'config.condition.scope.description':
      'Control whether to target all editable fields or only specific fields.',
    'config.condition.memo.title': 'Memo',
    'config.condition.memo.label': 'Condition memo',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
