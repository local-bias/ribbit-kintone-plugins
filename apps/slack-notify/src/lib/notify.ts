import {
  evaluateConditions,
  isTriggerEnabled,
  type NotifyRecordLike,
  type NotifyTriggerType,
  renderTemplate,
} from '@repo/record-notify';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildSlackMessage, isValidChannelId } from './slack';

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

export type PlannedMessage = {
  conditionId: string;
  channelId: string;
  message: string;
};

/**
 * 1 つの条件について、このイベントで送るメッセージを作る。送らない場合は null。
 */
export const planMessage = (
  condition: PluginCondition,
  context: NotifyContext
): PlannedMessage | null => {
  if (!isValidChannelId(condition.channelId)) {
    return null;
  }
  if (!isTriggerEnabled(condition, context.trigger, context.nextStatus)) {
    return null;
  }
  if (!evaluateConditions(context.record, condition)) {
    return null;
  }
  const text = renderTemplate(condition.template, {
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
    condition.includeRecordLink && !text.includes(context.recordUrl)
      ? `${text}\n${context.recordUrl}`.trim()
      : text;
  if (withLink === '') {
    return null;
  }
  return {
    conditionId: condition.id,
    channelId: condition.channelId.trim(),
    message: buildSlackMessage({
      text: withLink,
      mentionUserIds: condition.mentionUserIds,
      mentionChannel: condition.mentionChannel,
    }),
  };
};
