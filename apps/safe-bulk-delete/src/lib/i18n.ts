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
      '一覧画面の上部に表示するボタンの名前です。空欄の場合は「一括削除」と表示します。',
    'config.condition.buttonLabel.label': 'ボタンの名前',
    'config.condition.buttonLabel.placeholder': '例: 古い問い合わせを削除',
    'config.form.section.views': '表示する一覧の制限',
    'config.form.description.views':
      '有効にすると、指定した一覧でだけボタンを表示します。削除してよいレコードだけが並ぶ一覧に絞ると、誤操作を防げます。',
    'config.condition.targetViewsEnabled.label': 'ボタンを表示する一覧を制限する',
    'config.condition.targetViews.label': '対象の一覧',
    'config.condition.targetViews.placeholder': '一覧を選択してください',
    'config.form.section.safety': '削除前の確認',
    'config.form.description.safety':
      '削除したレコードは kintone の標準機能では元に戻せません。既定ではバックアップの保存と件数の入力を必須にしています。',
    'config.condition.backupRequired.label': '削除の前にCSVバックアップの保存を必須にする',
    'config.condition.countConfirmationRequired.label': '削除の前に対象件数の入力を求める',
    'config.condition.maxRecords.label': '一度に削除できる上限件数',
    'config.condition.maxRecords.helper':
      '0 にすると上限なし。上限を超える場合は削除ボタンを押せません。',
    'desktop.button.default': '一括削除',
    'desktop.dialog.title': 'レコードの一括削除',
    'desktop.dialog.description':
      '表示中の一覧の絞り込み条件に一致するレコードを削除します。削除したレコードは元に戻せません。',
    'desktop.dialog.close': '閉じる',
    'desktop.dialog.cancel': 'キャンセル',
    'desktop.fetch.progress': '削除対象のレコードを確認しています',
    'desktop.review.count': '削除対象',
    'desktop.review.unit': '件',
    'desktop.review.noFilter':
      'この一覧には絞り込み条件がありません。アプリのすべてのレコードが削除対象です。',
    'desktop.review.empty': '削除対象のレコードはありません。',
    'desktop.review.overLimit':
      '設定された上限（{0}件）を超えているため削除できません。一覧の絞り込みで対象を減らしてください。',
    'desktop.review.sample': '対象の一部（レコード番号）',
    'desktop.backup.title': '1. バックアップを保存',
    'desktop.backup.button': 'CSVでバックアップを保存',
    'desktop.backup.saved': '保存しました',
    'desktop.backup.optional': 'バックアップの保存は任意です。',
    'desktop.backup.omitSubtable':
      'サブテーブルはこのCSVに含まれません。必要な場合は kintone 標準の「ファイルに書き出す」もご利用ください。',
    'desktop.backup.omitFile':
      '添付ファイルはファイル名だけを残します。ファイル本体は含まれません。',
    'desktop.confirm.title': '2. 件数を入力して確定',
    'desktop.confirm.label': '削除する件数を半角数字で入力',
    'desktop.confirm.helper': '上の「削除対象」と同じ数字を入力すると、削除ボタンを押せます。',
    'desktop.execute.button': '{0}件を削除する',
    'desktop.execute.progress': '削除しています',
    'desktop.done.title': '{0}件のレコードを削除しました。',
    'desktop.done.reload': '一覧を更新する',
    'desktop.error.title': '削除を完了できませんでした',
    'desktop.error.partial':
      '{0}件は削除済みです。残りは削除されていません。一覧を更新して状況を確認してください。',
    'desktop.error.fetch': '削除対象のレコードを取得できませんでした',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this configuration.',
    'config.condition.memo.label': 'Condition memo',
    'config.form.section.button': 'Button',
    'config.form.description.button':
      'Label of the button shown at the top of the record list. Leave blank to show "Bulk delete".',
    'config.condition.buttonLabel.label': 'Button label',
    'config.condition.buttonLabel.placeholder': 'e.g. Delete old inquiries',
    'config.form.section.views': 'Limit to specific views',
    'config.form.description.views':
      'When enabled, the button is shown only in the selected views. Limiting it to views that list only deletable records helps prevent mistakes.',
    'config.condition.targetViewsEnabled.label': 'Show the button only in selected views',
    'config.condition.targetViews.label': 'Views',
    'config.condition.targetViews.placeholder': 'Select views',
    'config.form.section.safety': 'Checks before deleting',
    'config.form.description.safety':
      'Deleted records cannot be restored with standard kintone features. By default, saving a backup and typing the count are required.',
    'config.condition.backupRequired.label': 'Require saving a CSV backup before deleting',
    'config.condition.countConfirmationRequired.label':
      'Require typing the record count before deleting',
    'config.condition.maxRecords.label': 'Maximum records per deletion',
    'config.condition.maxRecords.helper':
      'Set 0 for no limit. Deletion is blocked when the count exceeds this limit.',
    'desktop.button.default': 'Bulk delete',
    'desktop.dialog.title': 'Bulk delete records',
    'desktop.dialog.description':
      'Deletes the records that match the current view filter. Deleted records cannot be restored.',
    'desktop.dialog.close': 'Close',
    'desktop.dialog.cancel': 'Cancel',
    'desktop.fetch.progress': 'Checking the records to delete',
    'desktop.review.count': 'Records to delete',
    'desktop.review.unit': '',
    'desktop.review.noFilter': 'This view has no filter. Every record in the app will be deleted.',
    'desktop.review.empty': 'There are no records to delete.',
    'desktop.review.overLimit':
      'The count exceeds the configured limit ({0}). Narrow the view filter to reduce the records.',
    'desktop.review.sample': 'Some of the records (record numbers)',
    'desktop.backup.title': '1. Save a backup',
    'desktop.backup.button': 'Save CSV backup',
    'desktop.backup.saved': 'Saved',
    'desktop.backup.optional': 'Saving a backup is optional.',
    'desktop.backup.omitSubtable':
      'Tables are not included in this CSV. Use the standard kintone export if you need them.',
    'desktop.backup.omitFile': 'Only attachment file names are kept, not the files themselves.',
    'desktop.confirm.title': '2. Type the count to confirm',
    'desktop.confirm.label': 'Type the number of records to delete',
    'desktop.confirm.helper': 'Type the same number as "Records to delete" to enable deletion.',
    'desktop.execute.button': 'Delete {0} records',
    'desktop.execute.progress': 'Deleting',
    'desktop.done.title': 'Deleted {0} records.',
    'desktop.done.reload': 'Refresh the list',
    'desktop.error.title': 'Could not finish deleting',
    'desktop.error.partial':
      '{0} records were deleted. The rest were not. Refresh the list to check.',
    'desktop.error.fetch': 'Could not load the records to delete',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
