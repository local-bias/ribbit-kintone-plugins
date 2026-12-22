import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この設定条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',
    'config.form.section.button': 'ボタン',
    'config.form.description.button':
      '一覧画面の上部に表示するボタンの名前です。空欄の場合は「ステータス一括変更」と表示します。',
    'config.condition.buttonLabel.label': 'ボタンの名前',
    'config.condition.buttonLabel.placeholder': '例: まとめて承認',
    'config.form.section.views': '表示する一覧の制限',
    'config.form.description.views': '有効にすると、指定した一覧でだけボタンを表示します。',
    'config.condition.targetViewsEnabled.label': 'ボタンを表示する一覧を制限する',
    'config.condition.targetViews.label': '対象の一覧',
    'config.condition.targetViews.placeholder': '一覧を選択してください',
    'config.form.section.actions': '一括実行できるアクション',
    'config.form.description.actions':
      '有効にすると、選んだアクションだけを一括実行できます。無効の場合は、プロセス管理のすべてのアクションが対象です。',
    'config.condition.allowedActionsEnabled.label': '一括実行できるアクションを制限する',
    'config.condition.allowedActions.label': 'アクション',
    'config.condition.allowedActions.placeholder': 'アクションを選択してください',
    'config.actions.disabled':
      'このアプリはプロセス管理が有効になっていません。アプリの設定でプロセス管理を有効にしてください。',
    'config.form.section.safety': '実行前の確認',
    'config.form.description.safety':
      'ステータスを進めると、kintone の標準機能ではまとめて戻せません。既定では対象件数の入力を必須にしています。',
    'config.condition.countConfirmationRequired.label': '実行の前に対象件数の入力を求める',
    'config.condition.maxRecords.label': '一度に変更できる上限件数',
    'config.condition.maxRecords.helper':
      '0 にすると上限なし。上限を超える場合は実行ボタンを押せません。',
    'desktop.button.default': 'ステータス一括変更',
    'desktop.dialog.title': 'ステータスの一括変更',
    'desktop.dialog.description':
      '表示中の一覧の絞り込み条件に一致するレコードに、選んだアクションをまとめて実行します。',
    'desktop.dialog.close': '閉じる',
    'desktop.dialog.cancel': 'キャンセル',
    'desktop.loading': 'プロセス管理の設定を確認しています',
    'desktop.disabled':
      'このアプリはプロセス管理が有効になっていないため、ステータスを変更できません。',
    'desktop.noActions':
      '一括実行できるアクションがありません。プラグインの設定を確認してください。',
    'desktop.action.label': '実行するアクション',
    'desktop.action.placeholder': 'アクションを選択してください',
    'desktop.fetch.progress': '対象のレコードを確認しています',
    'desktop.review.count': '対象',
    'desktop.review.unit': '件',
    'desktop.review.condition':
      '「{0}」のレコードのうち、一覧の絞り込み条件とアクションの実行条件に合うものが対象です。',
    'desktop.review.assigneeNote':
      '作業者が設定されている場合は、あなたが作業者のレコードだけが対象です。',
    'desktop.review.noFilter':
      'この一覧には絞り込み条件がありません。アプリ全体の「{0}」のレコードが対象です。',
    'desktop.review.empty': '対象のレコードはありません。',
    'desktop.review.overLimit':
      '設定された上限（{0}件）を超えているため実行できません。一覧の絞り込みで対象を減らしてください。',
    'desktop.review.sample': '対象の一部（レコード番号）',
    'desktop.assignee.label': '次の作業者のログイン名',
    'desktop.assignee.helper':
      '「{0}」では作業者を1人選ぶ必要があります。kintone のログイン名を入力してください。',
    'desktop.confirm.label': '実行する件数を半角数字で入力',
    'desktop.confirm.helper': '上の「対象」と同じ数字を入力すると、実行ボタンを押せます。',
    'desktop.execute.button': '{0}件に「{1}」を実行',
    'desktop.execute.progress': 'ステータスを変更しています',
    'desktop.done.title': '{0}件のステータスを「{1}」に変更しました。',
    'desktop.done.reload': '一覧を更新する',
    'desktop.error.title': '一括変更を完了できませんでした',
    'desktop.error.partial':
      '{0}件は変更済みです。残りは変更されていません。一覧を更新して状況を確認してください。',
    'desktop.error.load': 'プロセス管理の設定を取得できませんでした',
    'desktop.error.fetch': '対象のレコードを取得できませんでした',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this configuration.',
    'config.condition.memo.label': 'Condition memo',
    'config.form.section.button': 'Button',
    'config.form.description.button':
      'Label of the button shown at the top of the record list. Leave blank to show "Bulk status change".',
    'config.condition.buttonLabel.label': 'Button label',
    'config.condition.buttonLabel.placeholder': 'e.g. Approve all',
    'config.form.section.views': 'Limit to specific views',
    'config.form.description.views':
      'When enabled, the button is shown only in the selected views.',
    'config.condition.targetViewsEnabled.label': 'Show the button only in selected views',
    'config.condition.targetViews.label': 'Views',
    'config.condition.targetViews.placeholder': 'Select views',
    'config.form.section.actions': 'Actions available in bulk',
    'config.form.description.actions':
      'When enabled, only the selected actions can be run in bulk. Otherwise every process management action is available.',
    'config.condition.allowedActionsEnabled.label': 'Limit the actions available in bulk',
    'config.condition.allowedActions.label': 'Actions',
    'config.condition.allowedActions.placeholder': 'Select actions',
    'config.actions.disabled':
      'Process management is not enabled for this app. Enable it in the app settings.',
    'config.form.section.safety': 'Checks before running',
    'config.form.description.safety':
      'Status changes cannot be undone in bulk with standard kintone features. By default, typing the record count is required.',
    'config.condition.countConfirmationRequired.label':
      'Require typing the record count before running',
    'config.condition.maxRecords.label': 'Maximum records per run',
    'config.condition.maxRecords.helper':
      'Set 0 for no limit. Running is blocked when the count exceeds this limit.',
    'desktop.button.default': 'Bulk status change',
    'desktop.dialog.title': 'Bulk status change',
    'desktop.dialog.description':
      'Runs the selected action on every record that matches the current view filter.',
    'desktop.dialog.close': 'Close',
    'desktop.dialog.cancel': 'Cancel',
    'desktop.loading': 'Checking the process management settings',
    'desktop.disabled':
      'Process management is not enabled for this app, so statuses cannot be changed.',
    'desktop.noActions': 'No actions are available in bulk. Check the plugin settings.',
    'desktop.action.label': 'Action to run',
    'desktop.action.placeholder': 'Select an action',
    'desktop.fetch.progress': 'Checking the target records',
    'desktop.review.count': 'Records',
    'desktop.review.unit': '',
    'desktop.review.condition':
      'Records in "{0}" that match the view filter and the action condition are included.',
    'desktop.review.assigneeNote':
      'When the status has assignees, only records assigned to you are included.',
    'desktop.review.noFilter':
      'This view has no filter. Every record in "{0}" across the app is included.',
    'desktop.review.empty': 'There are no target records.',
    'desktop.review.overLimit':
      'The count exceeds the configured limit ({0}). Narrow the view filter to reduce the records.',
    'desktop.review.sample': 'Some of the records (record numbers)',
    'desktop.assignee.label': 'Login name of the next assignee',
    'desktop.assignee.helper': '"{0}" needs exactly one assignee. Enter a kintone login name.',
    'desktop.confirm.label': 'Type the number of records',
    'desktop.confirm.helper': 'Type the same number as "Records" to enable the button.',
    'desktop.execute.button': 'Run "{1}" on {0} records',
    'desktop.execute.progress': 'Changing statuses',
    'desktop.done.title': 'Changed {0} records to "{1}".',
    'desktop.done.reload': 'Refresh the list',
    'desktop.error.title': 'Could not finish the bulk change',
    'desktop.error.partial':
      '{0} records were changed. The rest were not. Refresh the list to check.',
    'desktop.error.load': 'Could not load the process management settings',
    'desktop.error.fetch': 'Could not load the target records',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
