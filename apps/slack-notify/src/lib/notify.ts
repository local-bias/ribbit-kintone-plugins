import { type NotifyContext, renderNotifyBody } from '@repo/record-notify';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildSlackMessage, isValidChannelId } from './slack';

export type { NotifyContext };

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
  const withLink = renderNotifyBody(condition, context);
  if (withLink === null) {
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
