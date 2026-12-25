import { createNotifyEventHandler, NOTIFY_EVENTS } from '@repo/record-notify/kintone';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, PLUGIN_NAME_FOR_LOG } from '@/lib/global';
import { t } from '@/lib/i18n';
import { planMessage } from '@/lib/notify';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { sendChatworkMessage } from '@/lib/send';

const TRIGGER_LABEL_KEYS = {
  create: 'desktop.trigger.create',
  edit: 'desktop.trigger.edit',
  status: 'desktop.trigger.status',
} as const;

manager.add(
  [...NOTIFY_EVENTS],
  createNotifyEventHandler({
    restoreConditions: () => restorePluginConfig().config.conditions.filter(isPluginConditionMet),
    guestSpaceId: GUEST_SPACE_ID,
    pluginNameForLog: PLUGIN_NAME_FOR_LOG,
    getTriggerLabel: (trigger) => t(TRIGGER_LABEL_KEYS[trigger]),
    getSendErrorMessage: () => t('desktop.error.send'),
    planMessage,
    sendMessage: (message) => sendChatworkMessage(message.roomId, message.message),
  })
);
