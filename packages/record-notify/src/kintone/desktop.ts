import type { NotifyContext } from '../notify';
import { type NotifyTriggerType, resolveTrigger } from '../trigger';
import { buildRecordUrl } from '../url';
import type { NotifyRecordLike } from '../value';

type KintoneDesktopGlobal = {
  app?: { getId?: () => number | null };
  getLoginUser?: () => { name?: string } | null;
};

const getKintoneDesktopApi = (): KintoneDesktopGlobal | undefined =>
  (globalThis as unknown as { kintone?: KintoneDesktopGlobal }).kintone;

export type NotifyEvent = {
  type: string;
  appId?: number | string;
  recordId?: number | string;
  record: NotifyRecordLike;
  nextStatus?: { value?: string };
  action?: { value?: string };
};

/**
 * レコードの保存・ステータス変更イベントを受け取り、
 * 各通知条件のメッセージ生成と並列送信を行う共通イベントハンドラを作成する。
 */
export const createNotifyEventHandler = <TCondition, TPlanned>(params: {
  restoreConditions: () => TCondition[];
  guestSpaceId?: string | number | null;
  pluginNameForLog: string;
  getTriggerLabel: (trigger: NotifyTriggerType) => string;
  getSendErrorMessage: () => string;
  planMessage: (condition: TCondition, context: NotifyContext) => TPlanned | null;
  sendMessage: (planned: TPlanned) => Promise<unknown>;
}) => {
  return async <TEvent>(rawEvent: TEvent): Promise<TEvent> => {
    const event = rawEvent as unknown as NotifyEvent;
    const trigger = resolveTrigger(event.type);
    if (!trigger) {
      return rawEvent;
    }

    const conditions = params.restoreConditions();
    if (conditions.length === 0) {
      return rawEvent;
    }

    const kintoneApi = getKintoneDesktopApi();
    const appId = event.appId ?? kintoneApi?.app?.getId?.() ?? '';
    const recordId = String(event.recordId ?? event.record.$id?.value ?? '');
    const recordUrl = buildRecordUrl({
      origin: location.origin,
      appId,
      recordId,
      guestSpaceId: params.guestSpaceId ?? undefined,
    });
    const context: NotifyContext = {
      trigger,
      record: event.record,
      recordId,
      recordUrl,
      userName: kintoneApi?.getLoginUser?.()?.name ?? '',
      nextStatus: event.nextStatus?.value ?? null,
      action: event.action?.value ?? null,
      triggerLabel: params.getTriggerLabel(trigger),
    };

    const messages = conditions
      .map((condition) => params.planMessage(condition, context))
      .filter((message): message is TPlanned => message !== null);
    if (messages.length === 0) {
      return rawEvent;
    }

    const results = await Promise.allSettled(
      messages.map((message) => params.sendMessage(message))
    );
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    );
    if (failures.length > 0) {
      console.error(`[${params.pluginNameForLog}] 通知の送信に失敗しました`, failures);
      const reason = failures[0]?.reason;
      const detail = reason instanceof Error ? reason.message : String(reason);
      // 保存・ステータス変更そのものは止めずに、通知だけ失敗したことを伝える
      window.alert(`${params.getSendErrorMessage()}\n${detail}`);
    }
    return rawEvent;
  };
};
