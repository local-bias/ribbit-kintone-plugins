import { evaluateConditions } from './condition';
import type { NotifyRuleBase } from './schema';
import { renderTemplate } from './template';
import { isTriggerEnabled, type NotifyTriggerType } from './trigger';
import type { NotifyRecordLike } from './value';

export type NotifyContext = {
  trigger: NotifyTriggerType;
  record: NotifyRecordLike;
  recordId: string;
  recordUrl: string;
  userName: string;
  nextStatus?: string | null;
  action?: string | null;
  triggerLabel: string;
};

/**
 * トリガー・絞り込み条件を評価し、ひな形とレコードリンクを組み立てた本文を返す。
 * 通知不要または本文が空なら null。
 */
export const renderNotifyBody = (
  rule: Pick<
    NotifyRuleBase,
    'triggers' | 'statusTo' | 'conditions' | 'conditionJoin' | 'template' | 'includeRecordLink'
  >,
  context: NotifyContext
): string | null => {
  if (!isTriggerEnabled(rule, context.trigger, context.nextStatus)) {
    return null;
  }
  if (!evaluateConditions(context.record, rule)) {
    return null;
  }
  const text = renderTemplate(rule.template, {
    record: context.record,
    variables: {
      recordId: context.recordId,
      recordUrl: context.recordUrl,
      user: context.userName,
      nextStatus: context.nextStatus,
      action: context.action,
      triggerLabel: context.triggerLabel,
    },
  }).trim();
  const withLink =
    rule.includeRecordLink && !text.includes(context.recordUrl)
      ? `${text}\n${context.recordUrl}`.trim()
      : text;
  if (withLink === '') {
    return null;
  }
  return withLink;
};
