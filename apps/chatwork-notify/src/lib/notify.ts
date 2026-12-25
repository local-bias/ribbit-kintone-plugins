import { type NotifyContext, renderNotifyBody } from '@repo/record-notify';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildChatworkMessage, isValidRoomId } from './chatwork';

export type { NotifyContext };

export type PlannedMessage = {
  conditionId: string;
  roomId: string;
  message: string;
};

/**
 * 1 つの条件について、このイベントで送るメッセージを作る。送らない場合は null。
 */
export const planMessage = (
  condition: PluginCondition,
  context: NotifyContext
): PlannedMessage | null => {
  if (!isValidRoomId(condition.roomId)) {
    return null;
  }
  const withLink = renderNotifyBody(condition, context);
  if (withLink === null) {
    return null;
  }
  return {
    conditionId: condition.id,
    roomId: condition.roomId.trim(),
    message: buildChatworkMessage({
      text: withLink,
      mentionAccountIds: condition.mentionAccountIds,
      mentionAll: condition.mentionAll,
    }),
  };
};
