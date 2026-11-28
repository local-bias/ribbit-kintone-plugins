import { bulkRequest } from '@konomi-app/kintone-utilities';
import { isDev } from '@/lib/global';
import type { PluginCondition } from '@/schema/plugin-config';
import { getDstGuestSpaceId } from './bridge-runner';
import type { BulkBridgePlan } from './bulk-bridge-planner';

/** 1リクエストで更新・作成・削除できるレコード数の上限(kintoneの制限) */
const RECORDS_PER_REQUEST = 100;

/**
 * 1回のバルクリクエストにまとめられるリクエスト数の上限(kintoneの制限)
 *
 * 1回のバルクリクエストがロールバックの単位になるため、反映済みの件数もこの単位で数えます。
 * `bulkRequest` にも同じ上限を明示して渡し、ライブラリの内部で別の単位に分割されないようにしています。
 * `@konomi-app/kintone-utilities` を更新する際は、`bulkRequest` の分割の仕様が変わっていないか確認してください。
 */
const REQUESTS_PER_BULK = 20;

/** 操作の種類ごとのレコード件数 */
export type BulkBridgeCounts = Readonly<{
  updated: number;
  created: number;
  deleted: number;
}>;

const EMPTY_COUNTS: BulkBridgeCounts = Object.freeze({ updated: 0, created: 0, deleted: 0 });

/** 件数の合計を求めます */
export const sumCounts = (counts: BulkBridgeCounts): number =>
  counts.updated + counts.created + counts.deleted;

/** 計画に含まれる更新・作成・削除の件数を求めます */
export const countPlan = (plan: BulkBridgePlan): BulkBridgeCounts => ({
  updated: plan.updates.length,
  created: plan.creates.length,
  deleted: plan.deleteIds.length,
});

const addCounts = (a: BulkBridgeCounts, b: BulkBridgeCounts): BulkBridgeCounts => ({
  updated: a.updated + b.updated,
  created: a.created + b.created,
  deleted: a.deleted + b.deleted,
});

const subtractCounts = (a: BulkBridgeCounts, b: BulkBridgeCounts): BulkBridgeCounts => ({
  updated: a.updated - b.updated,
  created: a.created - b.created,
  deleted: a.deleted - b.deleted,
});

/**
 * kintone がエラー応答を返したかどうかを判定します
 *
 * エラー応答が返った場合、失敗したバルクリクエストはロールバックされています。
 * 通信の切断やタイムアウトなど、応答そのものが得られなかった場合は、
 * サーバー側で反映が完了している可能性があるため`false`を返します。
 *
 * `kintone.api` は失敗時に応答の本文だけを返し、HTTPステータスは取得できないため、
 * 本文の形(`code` または `results` を持つか)で判定しています。判定できない場合は
 * 「結果不明」として扱い、利用者に連携先アプリの確認を促す側に倒します。
 */
export const isKintoneErrorResponse = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (('code' in error && typeof error.code === 'string') ||
    ('results' in error && Array.isArray(error.results)));

/**
 * 連携先アプリへの反映が途中で失敗したことを表すエラー
 *
 * バルクリクエストは1回ごとにロールバックされますが、それより前に送信した分は反映済みです。
 * 利用者が状況を把握できるよう、反映済みと未反映の件数を保持します。
 */
export class BulkBridgeCommitError extends Error {
  /** 失敗する前に反映が完了したレコードの件数 */
  readonly applied: BulkBridgeCounts;
  /** 失敗したバルクリクエストと、それ以降のレコードの件数 */
  readonly pending: BulkBridgeCounts;
  /** 送信時に発生したエラー */
  readonly originalError: unknown;
  /**
   * `pending` の分が反映されていないことが確実な場合は`true`
   *
   * `false` の場合、失敗したバルクリクエストの分は反映されたかどうか確認できていません。
   */
  readonly isRolledBack: boolean;

  constructor(params: {
    applied: BulkBridgeCounts;
    pending: BulkBridgeCounts;
    originalError: unknown;
  }) {
    super('Failed to apply changes to the destination app');
    this.name = 'BulkBridgeCommitError';
    this.applied = params.applied;
    this.pending = params.pending;
    this.originalError = params.originalError;
    this.isRolledBack = isKintoneErrorResponse(params.originalError);
  }
}

type BulkRequestItem = NonNullable<Parameters<typeof bulkRequest>[0]>['requests'][number];

/** 1リクエスト分の書き込みと、それが反映されるレコードの件数 */
interface CommitRequest {
  request: BulkRequestItem;
  counts: BulkBridgeCounts;
}

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/** 更新内容を、kintoneの上限(1リクエスト100件)に収まるリクエストへ分割します */
const toCommitRequests = (app: string, plan: BulkBridgePlan): CommitRequest[] => [
  ...chunk(plan.updates, RECORDS_PER_REQUEST).map((records) => ({
    request: { type: 'updateAllRecords' as const, params: { app, records } },
    counts: { ...EMPTY_COUNTS, updated: records.length },
  })),
  ...chunk(plan.creates, RECORDS_PER_REQUEST).map((creates) => ({
    request: {
      type: 'addAllRecords' as const,
      params: { app, records: creates.map(({ record }) => record) },
    },
    counts: { ...EMPTY_COUNTS, created: creates.length },
  })),
  ...chunk(plan.deleteIds, RECORDS_PER_REQUEST).map((ids) => ({
    request: { type: 'deleteRecords' as const, params: { app, ids } },
    counts: { ...EMPTY_COUNTS, deleted: ids.length },
  })),
];

const totalCounts = (requests: CommitRequest[]): BulkBridgeCounts =>
  requests.reduce((acc, { counts }) => addCounts(acc, counts), EMPTY_COUNTS);

/**
 * 組み立てた更新内容を、バルクリクエストでまとめて送信します
 *
 * kintoneの上限(1リクエスト100件・1回20リクエスト)に合わせて自前で分割し、
 * 最大2000レコードずつ送信します。バルクリクエストは1回ごとにロールバックされるため、
 * 途中で失敗した場合は反映済みの件数を {@link BulkBridgeCommitError} で通知します。
 *
 * @param params.onProgress - 反映済みのレコード件数と、反映するレコードの総数を受け取るコールバック
 * @throws {BulkBridgeCommitError} 送信に失敗した場合
 */
export const commitBulkBridge = async (params: {
  condition: PluginCondition;
  plan: BulkBridgePlan;
  onProgress: (done: number, total: number) => void;
}): Promise<void> => {
  const { condition, plan, onProgress } = params;

  const requests = toCommitRequests(condition.dstAppId, plan);
  const total = totalCounts(requests);

  let applied = EMPTY_COUNTS;
  for (const batch of chunk(requests, REQUESTS_PER_BULK)) {
    try {
      await bulkRequest({
        requests: batch.map(({ request }) => request),
        limit: REQUESTS_PER_BULK,
        guestSpaceId: getDstGuestSpaceId(condition),
        debug: isDev,
      });
    } catch (error) {
      throw new BulkBridgeCommitError({
        applied,
        pending: subtractCounts(total, applied),
        originalError: error,
      });
    }
    applied = addCounts(applied, totalCounts(batch));
    onProgress(sumCounts(applied), sumCounts(total));
  }
};
