import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この設定条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',

    'config.form.section.field': '番号を入れるフィールド',
    'config.form.description.field':
      '番号を入れる文字列（1行）フィールドを選びます。同時に保存されても番号が重ならないよう、このフィールドの「値の重複を禁止する」をオンにしてください。',
    'config.condition.field.label': 'フィールド',
    'config.condition.field.notUnique':
      'このフィールドは「値の重複を禁止する」がオフです。オンにすると、同時に保存されたときも番号が重なりません。',
    'config.condition.field.duplicate':
      '別の設定条件でも同じフィールドが選ばれています。番号が上書きされないよう、条件ごとに別のフィールドを選んでください。',

    'config.form.section.format': '番号の形',
    'config.form.description.format':
      '{yyyy} 西暦、{yy} 西暦下2桁、{MM} 月、{dd} 日、{fy} 年度、{fyy} 年度下2桁、{seq} 連番を組み合わせます。{seq} はちょうど1つ必要です。',
    'config.condition.template.label': '書式',
    'config.condition.template.noSeq': '{seq}（連番）を入れてください。',
    'config.condition.template.multipleSeq': '{seq}（連番）は1つだけにしてください。',
    'config.condition.template.missingPeriod':
      '書式に振り直し単位を区別できる日付記号が含まれていません。期間が変わっても連番が 1 に戻らない場合があります。',
    'config.condition.digits.label': '連番の桁数（足りない分は0で埋める）',
    'config.condition.preview': '例: {0}',

    'config.form.section.reset': '連番を1に戻す単位',
    'config.form.description.reset':
      '期間が変わると、連番を1から振り直します。期間は基準日で決めます。',
    'config.condition.reset.label': '振り直す単位',
    'config.condition.reset.none': '振り直さない',
    'config.condition.reset.year': '年ごと',
    'config.condition.reset.fiscalYear': '年度ごと',
    'config.condition.reset.month': '月ごと',
    'config.condition.reset.day': '日ごと',
    'config.condition.fiscalStartMonth.label': '年度の開始月',
    'config.condition.fiscalStartMonth.option': '{0}月',
    'config.condition.baseDate.label': '基準日のフィールド（空欄なら保存した日）',

    'config.form.section.behavior': '画面での動き',
    'config.form.description.behavior':
      '番号はレコードを保存した直後に付きます。CSVの読み込みやAPIで登録したレコードには付かないため、一覧のボタンでまとめて付けられます。',
    'config.condition.lockField.label': '作成・編集画面で番号のフィールドを編集できないようにする',
    'config.condition.showBulkButton.label':
      '一覧画面に「番号のないレコードに採番」ボタンを表示する',

    'desktop.error.assign':
      'レコードは保存しましたが、番号を付けられませんでした。レコードを開き直して保存し直すか、一覧の採番ボタンを使ってください。',
    'desktop.error.assignWithFields':
      'レコードは保存しましたが、番号を付けられませんでした（{0}）。レコードを開き直して保存し直すか、一覧の採番ボタンを使ってください。',
    'desktop.error.duplicateRetryExhausted':
      '番号が重ならないように付けられませんでした。時間をおいて保存し直してください。',
    'desktop.bulk.button': '番号のないレコードに採番',
    'desktop.bulk.buttonWithLabel': '番号のないレコードに採番（{0}）',
    'desktop.bulk.title': '番号のないレコードに採番',
    'desktop.bulk.description':
      '表示中の一覧の絞り込みに合い、{0} が空のレコードに、基準日の古い順で番号を付けます。',
    'desktop.bulk.close': '閉じる',
    'desktop.bulk.fetching': '番号のないレコードを探しています…',
    'desktop.bulk.count': '番号を付けるレコード',
    'desktop.bulk.unit': '件',
    'desktop.bulk.empty': '番号のないレコードはありません。',
    'desktop.bulk.sample': '付ける番号の例',
    'desktop.bulk.sampleNote':
      '※ 実行時の最新データで再計算するため、他ユーザーの操作により番号が変わる場合があります。',
    'desktop.bulk.execute': '採番する',
    'desktop.bulk.running': '番号を付けています…',
    'desktop.bulk.done': '{0} 件に番号を付けました。',
    'desktop.bulk.partialError': '（{0} 件はすでに番号を付けています）',
    'desktop.bulk.failed': '採番に失敗しました',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this configuration.',
    'config.condition.memo.label': 'Condition memo',

    'config.form.section.field': 'Field for the number',
    'config.form.description.field':
      'Choose a single-line text field for the number. Turn on "Prohibit duplicate values" for this field so numbers never collide even when records are saved at the same time.',
    'config.condition.field.label': 'Field',
    'config.condition.field.notUnique':
      '"Prohibit duplicate values" is off for this field. Turn it on so numbers never collide when records are saved at the same time.',
    'config.condition.field.duplicate':
      'Another condition uses the same field. Choose a different field for each condition to avoid overwriting numbers.',

    'config.form.section.format': 'Number format',
    'config.form.description.format':
      'Combine {yyyy} year, {yy} 2-digit year, {MM} month, {dd} day, {fy} fiscal year, {fyy} 2-digit fiscal year, and {seq} sequence. Exactly one {seq} is required.',
    'config.condition.template.label': 'Format',
    'config.condition.template.noSeq': 'Add {seq} (sequence).',
    'config.condition.template.multipleSeq': 'Use {seq} (sequence) only once.',
    'config.condition.template.missingPeriod':
      'The format does not include date tokens that distinguish the restart period. Numbers may not restart from 1 when the period changes.',
    'config.condition.digits.label': 'Sequence digits (padded with zeros)',
    'config.condition.preview': 'Example: {0}',

    'config.form.section.reset': 'When to restart from 1',
    'config.form.description.reset':
      'The sequence restarts from 1 when the period changes. The period is decided by the base date.',
    'config.condition.reset.label': 'Restart',
    'config.condition.reset.none': 'Never',
    'config.condition.reset.year': 'Every year',
    'config.condition.reset.fiscalYear': 'Every fiscal year',
    'config.condition.reset.month': 'Every month',
    'config.condition.reset.day': 'Every day',
    'config.condition.fiscalStartMonth.label': 'Fiscal year starts in',
    'config.condition.fiscalStartMonth.option': 'Month {0}',
    'config.condition.baseDate.label': 'Base date field (blank: the date the record is saved)',

    'config.form.section.behavior': 'Behavior',
    'config.form.description.behavior':
      'Numbers are assigned right after a record is saved. Records added by CSV import or the API are not numbered, so use the button on the record list to number them.',
    'config.condition.lockField.label': 'Prevent editing the number field on create/edit screens',
    'config.condition.showBulkButton.label':
      'Show a "Number unnumbered records" button on the record list',

    'desktop.error.assign':
      'The record was saved, but a number could not be assigned. Save the record again, or use the numbering button on the record list.',
    'desktop.error.assignWithFields':
      'The record was saved, but a number could not be assigned ({0}). Save the record again, or use the numbering button on the record list.',
    'desktop.error.duplicateRetryExhausted':
      'Could not assign a unique number. Please wait a moment and save again.',
    'desktop.bulk.button': 'Number unnumbered records',
    'desktop.bulk.buttonWithLabel': 'Number unnumbered records ({0})',
    'desktop.bulk.title': 'Number unnumbered records',
    'desktop.bulk.description':
      'Assigns numbers, oldest base date first, to records in the current view whose {0} is empty.',
    'desktop.bulk.close': 'Close',
    'desktop.bulk.fetching': 'Finding records without a number…',
    'desktop.bulk.count': 'Records to number',
    'desktop.bulk.unit': '',
    'desktop.bulk.empty': 'Every record already has a number.',
    'desktop.bulk.sample': 'Example numbers',
    'desktop.bulk.sampleNote':
      'Numbers are recalculated from the latest records when executed and may change if other users save records.',
    'desktop.bulk.execute': 'Assign numbers',
    'desktop.bulk.running': 'Assigning numbers…',
    'desktop.bulk.done': 'Numbered {0} records.',
    'desktop.bulk.partialError': ' ({0} records were already numbered)',
    'desktop.bulk.failed': 'Numbering failed',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
