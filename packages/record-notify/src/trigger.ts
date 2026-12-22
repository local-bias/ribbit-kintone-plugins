import type { NotifyRuleBase, NotifyTrigger } from './schema';

export type NotifyTriggerType = keyof NotifyTrigger;

/** 通知に使う kintone イベント */
export const NOTIFY_EVENTS = [
  'app.record.create.submit.success',
  'app.record.edit.submit.success',
  'app.record.detail.process.proceed',
] as const;

export type NotifyEventType = (typeof NOTIFY_EVENTS)[number];

/**
 * kintone イベントの種類から通知トリガーを求める。
 */
export const resolveTrigger = (eventType: string): NotifyTriggerType | null => {
  switch (eventType) {
    case 'app.record.create.submit.success':
      return 'create';
    case 'app.record.edit.submit.success':
      return 'edit';
    case 'app.record.detail.process.proceed':
      return 'status';
    default:
      return null;
  }
};

/**
 * このルールがトリガーで通知するかどうか。ステータス変更は移行先の絞り込みも見る。
 */
export const isTriggerEnabled = (
  rule: Pick<NotifyRuleBase, 'triggers' | 'statusTo'>,
  trigger: NotifyTriggerType,
  nextStatus?: string | null
): boolean => {
  if (!rule.triggers[trigger]) {
    return false;
  }
  if (trigger !== 'status' || rule.statusTo.length === 0) {
    return true;
  }
  return nextStatus ? rule.statusTo.includes(nextStatus) : false;
};
