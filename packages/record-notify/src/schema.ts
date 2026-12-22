import { z } from 'zod';

export const NotifyTriggerSchema = z.object({
  /** レコードを追加したとき */
  create: z.boolean(),
  /** レコードを編集して保存したとき */
  edit: z.boolean(),
  /** プロセス管理のアクションを実行したとき */
  status: z.boolean(),
});

export type NotifyTrigger = z.infer<typeof NotifyTriggerSchema>;

export const NotifyConditionOperatorSchema = z.enum([
  'equals',
  'notEquals',
  'contains',
  'notContains',
  'empty',
  'notEmpty',
]);

export type NotifyConditionOperator = z.infer<typeof NotifyConditionOperatorSchema>;

export const NotifyConditionSchema = z.object({
  id: z.string(),
  fieldCode: z.string(),
  operator: NotifyConditionOperatorSchema,
  value: z.string(),
});

export type NotifyCondition = z.infer<typeof NotifyConditionSchema>;

/**
 * 送信先に依存しない通知条件の共通部分。
 * 各プラグインはこれに送信先の設定（ルーム ID・チャンネル ID など）を足して使う。
 */
export const NotifyRuleBaseSchema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),
  /** 通知するタイミング */
  triggers: NotifyTriggerSchema,
  /** ステータス変更時、移行先がこのいずれかのときだけ通知する（空はすべて） */
  statusTo: z.array(z.string()),
  /** 絞り込み条件 */
  conditions: z.array(NotifyConditionSchema),
  /** 絞り込み条件の結合（すべて満たす / いずれかを満たす） */
  conditionJoin: z.enum(['and', 'or']),
  /** 本文のひな形 */
  template: z.string(),
  /** 本文の末尾にレコードへのリンクを付けるか */
  includeRecordLink: z.boolean(),
});

export type NotifyRuleBase = z.infer<typeof NotifyRuleBaseSchema>;

export const DEFAULT_NOTIFY_TEMPLATE = '{{$triggerLabel}}（レコードID: {{$recordId}}）';

export const getNewNotifyRuleBase = (id: string): NotifyRuleBase => ({
  id,
  memo: '',
  triggers: { create: true, edit: false, status: false },
  statusTo: [],
  conditions: [],
  conditionJoin: 'and',
  template: DEFAULT_NOTIFY_TEMPLATE,
  includeRecordLink: true,
});
