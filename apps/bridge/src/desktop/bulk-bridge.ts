import { css } from '@emotion/css';
import { getAllRecords, getAppId, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { dialog } from '@konomi-app/ui';
import { allKintoneAppsAtom } from '@repo/jotai';
import type { FieldConditionValue } from '@repo/kintone-react';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { format, t } from '@/lib/i18n';
import { store } from '@/lib/jotai';
import { isBulkBridgeConditionMet, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { generateErrorLog } from './actions';
import { describeBridgeOutcome, fetchDstProperties } from './bridge-runner';
import { commitBulkBridge, countPlan, sumCounts } from './bulk-bridge-commit';
import { canExecuteBulkBridge } from './bulk-bridge-permission';
import {
  type BulkBridgePlan,
  buildSrcQuery,
  filterSrcRecordsByConditions,
  intersectBulkBridgePlans,
  planBulkBridge,
} from './bulk-bridge-planner';
import { type BulkBridgeTally, describeTally, describeTargetError } from './bulk-bridge-report';
import { withLeaveGuard } from './leave-guard';
import { escapeHtml, type ResultLog, showResultDialog, toListHtml } from './result-dialog';

const CONTAINER_ID = 'ribbit-bridge-plus-bulk-bridge';

/**
 * 一括連携の進行ステップ
 *
 * `dialog` のステップクロームは本文と独立して表示され続けるため、
 * 確認(alert)と処理(queue)を行き来しても常に現在位置が分かります。
 */
const STEP = {
  confirmPrepare: 'bulk-bridge-confirm-prepare',
  prepare: 'bulk-bridge-prepare',
  confirmCommit: 'bulk-bridge-confirm-commit',
  commit: 'bulk-bridge-commit',
} as const;

const getStepItems = () => [
  { key: STEP.confirmPrepare, label: t('desktop.bulkBridge.step.confirmPrepare') },
  { key: STEP.prepare, label: t('desktop.bulkBridge.step.prepare') },
  { key: STEP.confirmCommit, label: t('desktop.bulkBridge.step.confirmCommit') },
  { key: STEP.commit, label: t('desktop.bulkBridge.step.commit') },
];

/** 連携先アプリの表示名を求める関数 */
type AppNameResolver = (condition: PluginCondition) => string;

/** 実行内容が確定した連携設定 */
interface PreparedTarget {
  condition: PluginCondition;
  appName: string;
  plan: BulkBridgePlan;
  tally: BulkBridgeTally;
}

/**
 * 更新準備を開始してよいかを確認します(ステップ1)
 *
 * 対象レコードの取得と照合にも時間がかかるため、処理を始める前に確認します。
 * この段階では連携先アプリへの書き込みは発生しません。
 *
 * @returns 利用者が続行を選んだ場合は`true`
 */
const confirmPreparation = async (params: {
  conditions: PluginCondition[];
  getAppName: AppNameResolver;
}): Promise<boolean> => {
  const { conditions, getAppName } = params;

  const rows = conditions
    .map((condition) => `<li style="margin:4px 0;">${escapeHtml(getAppName(condition))}</li>`)
    .join('');

  const { isConfirmed } = await dialog.alert({
    type: 'info',
    title: t('desktop.bulkBridge.start.title'),
    html: [
      `<div style="font-size:14px;text-align:left;min-width:360px;">`,
      `<p style="margin-bottom:8px;">${escapeHtml(t('desktop.bulkBridge.start.description'))}</p>`,
      `<p style="margin-bottom:4px;font-weight:bold;">${escapeHtml(t('desktop.bulkBridge.start.targets'))}</p>`,
      `<ul style="padding-left:1.2em;list-style:disc;">${rows}</ul>`,
      `</div>`,
    ].join(''),
    showCancelButton: true,
    confirmButtonText: t('desktop.bulkBridge.start.ok'),
    cancelButtonText: t('desktop.bulkBridge.confirm.cancel'),
  });

  return isConfirmed;
};

/**
 * 現在表示中の一覧ビューの絞り込み条件を返します
 *
 * 並び替えや取得件数を含まない、`where`句相当の文字列です。
 */
const getViewQueryCondition = (): string => {
  const getQueryCondition = kintone.app.getQueryCondition;
  if (typeof getQueryCondition !== 'function') {
    return '';
  }
  return getQueryCondition() ?? '';
};

/**
 * 更新元レコードを取得します
 *
 * - レガシー形式(srcQuery)はクエリに含めてAPI側で絞り込みます
 * - モダン形式(srcConditions)は取得済みレコードをクライアント側で評価します
 */
const collectSrcRecords = async (params: {
  condition: PluginCondition;
  appName: string;
  viewQuery: string;
}): Promise<kintoneAPI.RecordData[]> => {
  const { condition, appName, viewQuery } = params;

  const records = await getAllRecords({
    app: getAppId()!,
    query: buildSrcQuery(viewQuery, condition.srcQuery),
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
    onStep: ({ records }) => {
      dialog.setLabel(format(t('desktop.bulkBridge.loadingProgress'), appName, records.length));
    },
  });

  return filterSrcRecordsByConditions(records, condition.srcConditions as FieldConditionValue[]);
};

/**
 * 更新準備中にエラーになった設定の一覧を、確認ダイアログに載せるHTMLにします
 *
 * 失敗した設定は実行されないため、利用者がそれを知らないまま実行に進まないよう、
 * エラーの内容と合わせて明示します(キャンセルした場合も内容を確認できるようにするため)。
 */
const getFailedTargetsHtml = (failureMessages: string[]): string => {
  if (failureMessages.length === 0) {
    return '';
  }
  return [
    `<p style="margin:12px 0 4px;color:#c62828;font-weight:bold;">`,
    escapeHtml(t('desktop.bulkBridge.confirm.failedTargets')),
    `</p>`,
    toListHtml(failureMessages),
  ].join('');
};

/**
 * 実行前の確認ダイアログを表示します
 *
 * 実際に更新・作成・削除されるレコード数を提示するため、
 * このダイアログの時点で連携先レコードの照合まで完了している必要があります。
 *
 * @param failureMessages - 更新準備中にエラーになり、実行されない設定のエラー内容
 * @returns ユーザーが実行を承認した場合は`true`
 */
const confirmExecution = async (
  targets: PreparedTarget[],
  failureMessages: string[]
): Promise<boolean> => {
  const rows = targets.map(({ appName, tally }) => describeTally(appName, tally));

  const { isConfirmed } = await dialog.alert({
    type: 'warning',
    title: t('desktop.bulkBridge.confirm.title'),
    html: [
      `<div style="font-size:14px;text-align:left;min-width:360px;">`,
      `<p style="margin-bottom:8px;">${escapeHtml(t('desktop.bulkBridge.confirm.description'))}</p>`,
      toListHtml(rows),
      getFailedTargetsHtml(failureMessages),
      `</div>`,
    ].join(''),
    showCancelButton: true,
    confirmButtonText: t('desktop.bulkBridge.confirm.ok'),
    cancelButtonText: t('desktop.bulkBridge.confirm.cancel'),
  });

  return isConfirmed;
};

/** 更新元レコードの取得フェーズが、1設定あたりの準備進捗に占める割合 */
const COLLECT_PHASE_RATIO = 0.4;

/**
 * 1つの設定について、更新元レコードの取得と連携先レコードの照合を行います
 *
 * この時点ではデータの書き込みを行わないため、確認ダイアログでキャンセルされても
 * 連携先アプリには影響しません。
 *
 * @param params.onPhaseProgress - 設定内の進捗(0〜1)を受け取るコールバック
 */
const prepareTarget = async (params: {
  condition: PluginCondition;
  appName: string;
  viewQuery: string;
  onPhaseProgress: (ratio: number) => void;
}): Promise<PreparedTarget> => {
  const { condition, appName, viewQuery, onPhaseProgress } = params;

  // レコード取得の進捗が届くまでの間も、処理中の設定が分かるようにする
  dialog.setLabel(format(t('desktop.bulkBridge.loadingProgress'), appName, 0));

  const srcRecords = await collectSrcRecords({ condition, appName, viewQuery });
  onPhaseProgress(COLLECT_PHASE_RATIO);

  const dstProperties = await fetchDstProperties(condition);
  const plan = await planBulkBridge({
    condition,
    srcRecords,
    dstProperties,
    onProgress: (done, total) => {
      dialog.setLabel(format(t('desktop.bulkBridge.phase.resolving'), appName, done, total));
      onPhaseProgress(
        COLLECT_PHASE_RATIO + (done / Math.max(total, 1)) * (1 - COLLECT_PHASE_RATIO)
      );
    },
  });
  onPhaseProgress(1);

  return {
    condition,
    appName,
    plan,
    tally: {
      processed: srcRecords.length,
      ...countPlan(plan),
      skipped: plan.skippedCount,
    },
  };
};

/**
 * すべての設定について実行内容を確定します
 *
 * 設定単位でエラーを捕捉し、1つの設定が失敗しても他の設定の準備は継続します。
 */
const prepareTargets = async (params: {
  conditions: PluginCondition[];
  viewQuery: string;
  getAppName: AppNameResolver;
}): Promise<{ targets: PreparedTarget[]; logs: ResultLog[]; failureMessages: string[] }> => {
  const { conditions, viewQuery, getAppName } = params;

  const targets: PreparedTarget[] = [];
  const logs: ResultLog[] = [];
  const failureMessages: string[] = [];

  dialog.showQueue(
    conditions.map((condition) => ({ key: condition.id, label: getAppName(condition) })),
    t('desktop.bulkBridge.step.prepare')
  );

  for (const [index, condition] of conditions.entries()) {
    const appName = getAppName(condition);

    dialog.activateQueue(condition.id);
    const onPhaseProgress = (ratio: number) =>
      dialog.setProgress(Math.round(((index + ratio) / conditions.length) * 100));
    onPhaseProgress(0);

    try {
      const target = await prepareTarget({ condition, appName, viewQuery, onPhaseProgress });

      if (sumCounts(target.tally) > 0) {
        dialog.completeQueue(condition.id);
        targets.push(target);
      } else {
        // 更新対象が無い設定も、内訳が分かるようログには残す
        dialog.skipQueue(condition.id);
        logs.push({
          message:
            target.tally.processed > 0
              ? describeTally(appName, target.tally)
              : format(t('desktop.bulkBridge.result.noTarget'), appName),
          status: 'skip',
        });
      }

      for (const reason of target.plan.skipReasons) {
        logs.push({
          message: describeBridgeOutcome(appName, { type: 'skipped', reason }),
          status: 'skip',
        });
      }
    } catch (error) {
      // 更新先アプリのフィールド取得に失敗した場合など、設定単位で継続不能なエラー
      console.error(error);
      dialog.failQueue(condition.id);
      const message = describeTargetError(appName, error);
      failureMessages.push(message);
      logs.push({ message, status: 'error' });
    }
  }
  dialog.setProgress(100);

  return { targets, logs, failureMessages };
};

/** 実行直前の再計画フェーズが、1設定あたりの実行進捗に占める割合 */
const REPLAN_PHASE_RATIO = 0.5;

/**
 * 承認された実行内容を、連携先アプリへまとめて反映します
 *
 * 確認ダイアログの表示中に他のユーザーがデータを変更している可能性があるため、
 * 設定ごとに実行直前で計画を作り直し、承認された範囲へ絞り込んでから送信します。
 * これにより、確認後に増えた対象を無断で更新・削除することがありません。
 */
const commitTargets = async (params: {
  targets: PreparedTarget[];
  viewQuery: string;
}): Promise<ResultLog[]> => {
  const { targets, viewQuery } = params;
  const logs: ResultLog[] = [];

  dialog.showQueue(
    targets.map(({ condition, appName }) => ({ key: condition.id, label: appName })),
    t('desktop.bulkBridge.step.commit')
  );

  for (const [index, target] of targets.entries()) {
    const { condition, appName } = target;

    dialog.activateQueue(condition.id);
    const onPhaseProgress = (ratio: number) =>
      dialog.setProgress(Math.round(((index + ratio) / targets.length) * 100));
    onPhaseProgress(0);

    try {
      // 確認後にデータが変化している可能性があるため、最新の状態で計画を作り直す
      const latest = await prepareTarget({
        condition,
        appName,
        viewQuery,
        onPhaseProgress: (ratio) => onPhaseProgress(ratio * REPLAN_PHASE_RATIO),
      });
      const plan = intersectBulkBridgePlans(target.plan, latest.plan);
      const counts = countPlan(plan);
      const appliedCount = sumCounts(counts);

      dialog.setLabel(format(t('desktop.bulkBridge.phase.committing'), appName, 0, appliedCount));
      await commitBulkBridge({
        condition,
        plan,
        onProgress: (done, total) => {
          dialog.setLabel(format(t('desktop.bulkBridge.phase.committing'), appName, done, total));
          onPhaseProgress(
            REPLAN_PHASE_RATIO + (done / Math.max(total, 1)) * (1 - REPLAN_PHASE_RATIO)
          );
        },
      });
      onPhaseProgress(1);

      // 実際に反映した件数を報告する(承認時から変化している場合がある)
      const tally: BulkBridgeTally = {
        processed: latest.tally.processed,
        ...counts,
        skipped: Math.max(latest.tally.processed - appliedCount, 0),
      };

      if (appliedCount > 0) {
        dialog.completeQueue(condition.id);
      } else {
        dialog.skipQueue(condition.id);
      }
      logs.push({
        message: describeTally(appName, tally),
        status: appliedCount > 0 ? 'success' : 'skip',
      });
    } catch (error) {
      // 途中まで反映された場合は、反映済みと未反映の件数がメッセージに含まれる
      console.error(error);
      dialog.failQueue(condition.id);
      logs.push({ message: describeTargetError(appName, error), status: 'error' });
    }
  }
  dialog.setProgress(100);

  return logs;
};

/** 一括連携の一連の流れの結果。利用者が中断した場合は`cancelled` */
type BulkBridgeFlowResult = { type: 'cancelled' } | { type: 'finished'; logs: ResultLog[] };

/**
 * 確認と処理を交互に進める、一括連携の一連の流れです
 *
 * ステップクロームは本文(確認ダイアログ・処理中のキュー)と独立して表示され続けるため、
 * 4つの工程のどこにいるのか、どこから書き込みが発生するのかが常に分かります。
 */
const runBulkBridgeFlow = async (params: {
  conditions: PluginCondition[];
  viewQuery: string;
}): Promise<BulkBridgeFlowResult> => {
  const { conditions, viewQuery } = params;

  dialog.showSteps(getStepItems(), {
    title: t('desktop.bulkBridge.title'),
    label: t('desktop.bulkBridge.loadingApps'),
  });

  // ─── ステップ1: 更新準備の確認 ────────────────────
  dialog.activateStep(STEP.confirmPrepare);
  const apps = await store.get(allKintoneAppsAtom);
  const getAppName: AppNameResolver = (condition) => {
    const app = apps.find((app) => app.appId === condition.dstAppId);
    return app ? app.name : `アプリID ${condition.dstAppId}`;
  };

  if (!(await confirmPreparation({ conditions, getAppName }))) {
    return { type: 'cancelled' };
  }
  dialog.completeStep(STEP.confirmPrepare);

  // ─── ステップ2: 更新準備(この時点では書き込まない) ───
  dialog.activateStep(STEP.prepare);
  let prepared: Awaited<ReturnType<typeof prepareTargets>>;
  try {
    prepared = await prepareTargets({ conditions, viewQuery, getAppName });
  } catch (error) {
    dialog.failStep(STEP.prepare);
    throw error;
  }
  if (prepared.failureMessages.length > 0) {
    dialog.failStep(STEP.prepare);
  } else {
    dialog.completeStep(STEP.prepare);
  }

  // 更新対象が1件も無い場合は、確認を挟まずスキップ理由やエラーを提示して終了する
  if (prepared.targets.length === 0) {
    dialog.skipStep(STEP.confirmCommit);
    dialog.skipStep(STEP.commit);
    return { type: 'finished', logs: prepared.logs };
  }

  // ─── ステップ3: 一括更新の確認 ────────────────────
  dialog.activateStep(STEP.confirmCommit);
  if (!(await confirmExecution(prepared.targets, prepared.failureMessages))) {
    dialog.skipStep(STEP.commit);
    return { type: 'cancelled' };
  }
  dialog.completeStep(STEP.confirmCommit);

  // ─── ステップ4: 一括更新(ここから書き込みが発生する) ───
  // 書き込み中にページを離れると途中までしか反映されないため、離脱を確認させる
  dialog.activateStep(STEP.commit);
  let commitLogs: ResultLog[];
  try {
    commitLogs = await withLeaveGuard(() =>
      commitTargets({ targets: prepared.targets, viewQuery })
    );
  } catch (error) {
    dialog.failStep(STEP.commit);
    throw error;
  }
  if (commitLogs.some(({ status }) => status === 'error')) {
    dialog.failStep(STEP.commit);
  } else {
    dialog.completeStep(STEP.commit);
  }

  return { type: 'finished', logs: [...commitLogs, ...prepared.logs] };
};

/**
 * 一括連携を実行します
 *
 * 更新内容を確定してから確認ダイアログを表示するため、提示する件数と
 * 実際に更新される件数が一致します。確認後は最新の状態で計画を作り直した上で、
 * 承認された範囲に絞り込んで反映します。
 */
const executeBulkBridge = async (): Promise<void> => {
  const { config } = restorePluginConfig();
  const conditions = config.conditions.filter(isBulkBridgeConditionMet);
  if (conditions.length === 0) {
    return;
  }

  // 一覧の絞り込み条件は確認前後で同じものを使う
  const viewQuery = getViewQueryCondition();

  let result: BulkBridgeFlowResult;
  try {
    result = await runBulkBridgeFlow({ conditions, viewQuery });
  } catch (error) {
    console.error(error);
    result = { type: 'finished', logs: [{ message: generateErrorLog(error), status: 'error' }] };
  } finally {
    dialog.hide();
  }

  if (result.type === 'cancelled') {
    return;
  }
  if (result.logs.length === 0) {
    await dialog.alert({
      type: 'info',
      title: t('desktop.bulkBridge.title'),
      description: t('desktop.bulkBridge.noTargetRecords'),
    });
    return;
  }
  await showResultDialog(result.logs);
};

/**
 * レコード一覧画面のヘッダーに一括連携ボタンを描画します
 */
const mountBulkBridgeButton = (): void => {
  const headerMenuSpaceElement = kintone.app.getHeaderMenuSpaceElement();
  if (!headerMenuSpaceElement) {
    return;
  }

  // 一覧の再描画で重複しないよう、既存のボタンを除去してから追加する
  document.getElementById(CONTAINER_ID)?.remove();

  const container = document.createElement('div');
  container.id = CONTAINER_ID;
  container.classList.add(css`
    display: inline-block;
    margin: 0 4px;
    vertical-align: top;
  `);

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = t('desktop.bulkBridge.button');
  button.classList.add(css`
    display: inline-block;
    box-sizing: border-box;
    border: 1px solid #e3e7e8;
    background-color: #f7f9fa;
    height: 48px;
    line-height: 48px;
    padding: 0 16px;
    font-size: 14px;
    color: #374151;
    transition: all 250ms ease;
    &:hover {
      background-color: #edf2f7;
      color: #3498db;
    }
  `);

  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await executeBulkBridge();
    } catch (error) {
      console.error(error);
      await showResultDialog([{ message: generateErrorLog(error), status: 'error' }]);
    } finally {
      button.disabled = false;
    }
  });

  container.append(button);
  headerMenuSpaceElement.append(container);
};

manager.add(['app.record.index.show'], async (event) => {
  const { config } = restorePluginConfig();

  if (!config.common.isBulkBridgeEnabled) {
    return event;
  }
  if (!config.conditions.some(isBulkBridgeConditionMet)) {
    return event;
  }
  if (!(await canExecuteBulkBridge(config.common))) {
    return event;
  }

  mountBulkBridgeButton();

  return event;
});
