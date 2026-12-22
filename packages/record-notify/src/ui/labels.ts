export type NotifyUiLang = 'ja' | 'en';

const LABELS = {
  ja: {
    triggersTitle: '通知するタイミング',
    triggersDescription:
      'ブラウザで保存したときや、プロセス管理のアクションを実行したときに通知します。CSV の読み込みや API、他のプラグインによる一括処理では通知されません。',
    triggerCreate: 'レコードを追加したとき',
    triggerEdit: 'レコードを編集して保存したとき',
    triggerStatus: 'ステータスを変更したとき',
    statusTo: '通知する移行先のステータス（空欄はすべて）',
    statusToPlaceholder: 'ステータスを選択',
    statusDisabled: 'このアプリはプロセス管理が有効になっていません。',
    conditionsTitle: '通知するレコードの条件',
    conditionsDescription:
      '条件を追加すると、合うレコードだけを通知します。条件がない場合はすべて通知します。',
    join: '複数の条件の扱い',
    joinAnd: 'すべてに合う',
    joinOr: 'いずれかに合う',
    field: 'フィールド',
    operator: '条件',
    value: '値',
    add: '条件を追加',
    remove: '条件を削除',
    operators: {
      equals: 'と等しい',
      notEquals: 'と等しくない',
      contains: 'を含む',
      notContains: 'を含まない',
      empty: 'が空',
      notEmpty: 'が空でない',
    },
    templateTitle: '本文',
    templateDescription:
      '{{フィールドコード}} でフィールドの値を差し込めます。ほかに {{$triggerLabel}}（通知の種類）、{{$recordId}}、{{$recordUrl}}、{{$user}}（操作した人）、{{$nextStatus}}（移行先のステータス）、{{$action}}（実行したアクション）が使えます。',
    template: '本文のひな形',
    includeRecordLink: '本文の最後にレコードへのリンクを付ける',
    unknownFields: '次のフィールドコードはアプリにありません: {0}',
  },
  en: {
    triggersTitle: 'When to notify',
    triggersDescription:
      'Notifications are sent when a record is saved in the browser or a process action is run. CSV imports, the API and bulk changes by other plugins do not send notifications.',
    triggerCreate: 'When a record is added',
    triggerEdit: 'When a record is edited and saved',
    triggerStatus: 'When the status changes',
    statusTo: 'Only for these next statuses (blank for all)',
    statusToPlaceholder: 'Select statuses',
    statusDisabled: 'Process management is not enabled for this app.',
    conditionsTitle: 'Records to notify',
    conditionsDescription:
      'Add conditions to notify only matching records. Without conditions, every record is notified.',
    join: 'With multiple conditions',
    joinAnd: 'Match all',
    joinOr: 'Match any',
    field: 'Field',
    operator: 'Operator',
    value: 'Value',
    add: 'Add condition',
    remove: 'Remove condition',
    operators: {
      equals: 'equals',
      notEquals: 'does not equal',
      contains: 'contains',
      notContains: 'does not contain',
      empty: 'is empty',
      notEmpty: 'is not empty',
    },
    templateTitle: 'Message',
    templateDescription:
      'Use {{field code}} to insert a field value. You can also use {{$triggerLabel}}, {{$recordId}}, {{$recordUrl}}, {{$user}}, {{$nextStatus}} and {{$action}}.',
    template: 'Message template',
    includeRecordLink: 'Add a link to the record at the end',
    unknownFields: 'These field codes do not exist in the app: {0}',
  },
} as const;

export type NotifyUiLabels = (typeof LABELS)['ja'];

export const getNotifyUiLabels = (lang: string | undefined): NotifyUiLabels =>
  (lang === 'en' ? LABELS.en : LABELS.ja) as NotifyUiLabels;
