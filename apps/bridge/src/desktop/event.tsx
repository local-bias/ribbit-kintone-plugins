import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { FieldConditionValue } from '@repo/design-system';
import { allKintoneAppsAtom } from '@repo/jotai';
import { dialog } from '@repo/ui/web-components';
import { bridgeEdition } from '#edition';
import { manager } from '@/lib/event-manager';
import { isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { store } from '@/lib/jotai';
import { isUsagePluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import {
  canExecuteAction,
  generateErrorLog,
  getAbstractEventType,
  shouldExecuteForProcess,
} from './actions';
import { describeBridgeOutcome, fetchDstProperties, runBridgeForRecord } from './bridge-runner';
import { showResultDialog } from './result-dialog';

const allEvents: kintoneAPI.js.EventType[] = [...bridgeEdition.desktopEvents];

manager.add(
  ['app.record.create.show', 'app.record.edit.show', 'app.record.detail.show'],
  async (event) => {
    // レコード作成・編集・詳細画面の表示イベントでは、アプリ情報を事前に取得しておく
    const { config } = restorePluginConfig();
    if (config.conditions.length === 0) {
      return event;
    }

    await store.get(allKintoneAppsAtom);

    return event;
  }
);

manager.add(allEvents, async (event) => {
  try {
    const abstractType = getAbstractEventType(event.type);
    if (!abstractType) {
      if (isDev) {
        console.warn(`未対応のイベントタイプ: ${event.type}`);
      }
      return event;
    }

    dialog.showLoading('アプリ情報を取得しています');
    const { config } = restorePluginConfig();

    const currentRecord = event.record;

    // triggerEvents でフィルタ
    let conditions = config.conditions.filter(isUsagePluginConditionMet).filter((condition) => {
      const triggerEvents = condition.triggerEvents ?? ['create', 'update'];
      return triggerEvents.includes(abstractType);
    });

    // プロセスイベントの場合、アクション・ステータスでさらにフィルタ
    if (abstractType === 'process') {
      const processEvent = event as unknown as {
        action: { value: string };
        nextStatus: { value: string };
      };
      conditions = conditions.filter((condition) =>
        shouldExecuteForProcess({
          condition,
          action: processEvent.action.value,
          nextStatus: processEvent.nextStatus.value,
        })
      );
    }

    if (conditions.length === 0) {
      dialog.hide();
      return event;
    }

    const auth = await bridgeEdition.authenticate();
    if (!auth.authorized) {
      dialog.hide();
      await dialog.alert({
        type: 'error',
        title: t('desktop.auth.errorTitle'),
        description: auth.errorMessage,
      });
      return event;
    }

    const apps = await store.get(allKintoneAppsAtom);

    // まず画面通知用にアプリ情報を取得しておく
    const targetApps: { [conditionId: string]: kintoneAPI.App | null } = {};
    for (const condition of conditions) {
      const app = apps.find((app) => app.appId === condition.dstAppId);
      targetApps[condition.id] = app ?? null;
    }

    const queueTitle =
      abstractType === 'delete'
        ? '関連する他のアプリを処理しています'
        : '関連する他のアプリを更新しています';

    dialog.showQueue(
      conditions.map((condition) => {
        const app = targetApps[condition.id];
        const appName = app ? app.name : `アプリID ${condition.dstAppId}`;
        return { key: condition.id, label: appName };
      }),
      queueTitle
    );

    const logs: { message: string; status: 'success' | 'skip' | 'error' }[] = [];

    for (const condition of conditions) {
      let log = '';
      let logStatus: 'success' | 'skip' | 'error' = 'success';
      const app = apps.find((app) => app.appId === condition.dstAppId);
      const appName = app ? app.name : `アプリID ${condition.dstAppId}`;
      try {
        dialog.activateQueue(condition.id);

        // 実行条件の判定
        const srcRecord = event.record;
        const currentRecordId =
          'recordId' in event
            ? String((event as { recordId: number }).recordId)
            : (currentRecord.$id?.value as string);

        const dynamicQuery = `$id = ${currentRecordId}`;
        const srcQuery = condition.srcQuery
          ? `${condition.srcQuery} and ${dynamicQuery}`
          : dynamicQuery;

        const canExecute = await canExecuteAction({
          record: srcRecord,
          query: srcQuery,
          srcConditions: condition.srcConditions as FieldConditionValue[],
        });

        if (!canExecute) {
          log = `${appName}: レコードが実行条件を満たさないため、処理をスキップしました`;
          logs.push({ message: log, status: 'skip' });
          dialog.skipQueue(condition.id);
          continue;
        }

        const dstProperties = await fetchDstProperties(condition);
        const outcome = await runBridgeForRecord({ condition, srcRecord, dstProperties });

        log = describeBridgeOutcome(appName, outcome);
        if (outcome.type === 'skipped') {
          logStatus = 'skip';
          dialog.skipQueue(condition.id);
        } else {
          logStatus = 'success';
          dialog.completeQueue(condition.id);
        }
      } catch (error: any) {
        dialog.failQueue(condition.id);
        console.error(error);
        // エラーの内容は複数行になりうるため、どのアプリのエラーか分かるよう先頭に付ける
        log = `${appName}: ${generateErrorLog(error)}`;
        logStatus = 'error';
      }
      logs.push({ message: log, status: logStatus });
    }

    if (config.common.showResult) {
      await showResultDialog(logs);
    } else {
      // 最後のタスクの実行可否が画面上で判断できない場合があるため、0.3秒待ってから完了とする
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  } finally {
    dialog.hide();
  }

  return event;
});
