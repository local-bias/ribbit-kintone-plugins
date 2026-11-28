import { format, t } from '@/lib/i18n';
import { generateErrorLog } from './actions';
import { BulkBridgeCommitError, type BulkBridgeCounts, sumCounts } from './bulk-bridge-commit';

/** 1つの設定で実際に行われる更新の内訳 */
export interface BulkBridgeTally extends BulkBridgeCounts {
  processed: number;
  skipped: number;
}

type CountKeys = {
  updated: Parameters<typeof t>[0];
  created: Parameters<typeof t>[0];
  deleted: Parameters<typeof t>[0];
};

/** 反映が完了した件数の表記 */
const DONE_KEYS: CountKeys = {
  updated: 'desktop.bulkBridge.result.updated',
  created: 'desktop.bulkBridge.result.created',
  deleted: 'desktop.bulkBridge.result.deleted',
};

/** まだ反映されていない(または結果が分からない)件数の表記 */
const PENDING_KEYS: CountKeys = {
  updated: 'desktop.bulkBridge.result.pendingUpdate',
  created: 'desktop.bulkBridge.result.pendingCreate',
  deleted: 'desktop.bulkBridge.result.pendingDelete',
};

/** 更新・作成・削除の件数を「更新N件 / 新規作成N件」の形にします。0件の内訳は省略します */
const describeCounts = (counts: BulkBridgeCounts, keys: CountKeys = DONE_KEYS): string =>
  (['updated', 'created', 'deleted'] as const)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => format(t(keys[kind]), counts[kind]))
    .join(' / ');

/**
 * 集計結果をメッセージに変換します
 */
export const describeTally = (appName: string, tally: BulkBridgeTally): string => {
  const parts = [format(t('desktop.bulkBridge.result.processed'), tally.processed)];
  const counts = describeCounts(tally);
  if (counts) {
    parts.push(counts);
  }
  if (tally.skipped > 0) {
    parts.push(format(t('desktop.bulkBridge.result.skipped'), tally.skipped));
  }
  return format(t('desktop.bulkBridge.result.summary'), appName, parts.join(' / '));
};

/**
 * 反映が途中で失敗した状況を、1行の要約にします
 *
 * kintone がエラー応答を返した場合は、失敗した分がロールバックされたことが確実です。
 * 応答が得られなかった場合は反映されたかどうか分からないため、断定せず確認を促します。
 */
const describeCommitFailure = (appName: string, error: BulkBridgeCommitError): string => {
  const applied = describeCounts(error.applied);
  const pending = describeCounts(error.pending, PENDING_KEYS);
  const hasApplied = sumCounts(error.applied) > 0;

  if (error.isRolledBack) {
    return hasApplied
      ? format(t('desktop.bulkBridge.result.partialFailure'), appName, applied, pending)
      : format(t('desktop.bulkBridge.result.failure'), appName, pending);
  }
  return hasApplied
    ? format(t('desktop.bulkBridge.result.partialUnknown'), appName, applied, pending)
    : format(t('desktop.bulkBridge.result.unknown'), appName, pending);
};

/**
 * 1つの設定で発生したエラーを、結果ダイアログに表示するメッセージに変換します
 *
 * 連携先アプリへの反映が途中で失敗した場合は、どこまで反映されたかを利用者が
 * 把握できるよう、反映済みと未反映の件数をエラーの内容と合わせて示します。
 */
export const describeTargetError = (appName: string, error: unknown): string => {
  if (!(error instanceof BulkBridgeCommitError)) {
    return `${appName}: ${generateErrorLog(error)}`;
  }
  return `${describeCommitFailure(appName, error)}\n${generateErrorLog(error.originalError)}`;
};
