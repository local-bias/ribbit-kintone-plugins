import {
  buildRecordUrl,
  NOTIFY_EVENTS,
  type NotifyRecordLike,
  resolveTrigger,
} from '@repo/record-notify';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, PLUGIN_NAME_FOR_LOG } from '@/lib/global';
import { t } from '@/lib/i18n';
import { planMessage } from '@/lib/notify';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { sendChatworkMessage } from '@/lib/send';

type NotifyEvent = {
  type: string;
  appId?: number | string;
  recordId?: number | string;
  record: NotifyRecordLike;
  nextStatus?: { value?: string };
  action?: { value?: string };
};

const TRIGGER_LABEL_KEYS = {
  create: 'desktop.trigger.create',
  edit: 'desktop.trigger.edit',
  status: 'desktop.trigger.status',
} as const;

manager.add([...NOTIFY_EVENTS], async (rawEvent) => {
  const event = rawEvent as unknown as NotifyEvent;
  const trigger = resolveTrigger(event.type);
  if (!trigger) {
    return rawEvent;
  }

  const { config } = restorePluginConfig();
  const conditions = config.conditions.filter(isPluginConditionMet);
  if (conditions.length === 0) {
    return rawEvent;
  }

  const appId = event.appId ?? kintone.app.getId() ?? '';
  const recordId = String(event.recordId ?? event.record.$id?.value ?? '');
  const recordUrl = buildRecordUrl({
    origin: location.origin,
    appId,
    recordId,
    guestSpaceId: GUEST_SPACE_ID,
  });
  const context = {
    trigger,
    record: event.record,
    recordId,
    recordUrl,
    userName: kintone.getLoginUser()?.name ?? '',
    nextStatus: event.nextStatus?.value ?? null,
    action: event.action?.value ?? null,
    triggerLabel: t(TRIGGER_LABEL_KEYS[trigger]),
  };

  const messages = conditions
    .map((condition) => planMessage(condition, context))
    .filter((message): message is NonNullable<typeof message> => message !== null);
  if (messages.length === 0) {
    return rawEvent;
  }

  const results = await Promise.allSettled(
    messages.map((message) => sendChatworkMessage(message.roomId, message.message))
  );
  const failures = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected'
  );
  if (failures.length > 0) {
    console.error(`[${PLUGIN_NAME_FOR_LOG}] 通知の送信に失敗しました`, failures);
    const reason = failures[0]?.reason;
    const detail = reason instanceof Error ? reason.message : String(reason);
    // 保存・ステータス変更そのものは止めずに、通知だけ失敗したことを伝える
    window.alert(`${t('desktop.error.send')}\n${detail}`);
  }
  return rawEvent;
});
