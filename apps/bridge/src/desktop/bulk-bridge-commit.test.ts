import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';
import type { BulkBridgePlan } from './bulk-bridge-planner';

const { bulkRequestMock } = vi.hoisted(() => ({ bulkRequestMock: vi.fn() }));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  bulkRequest: bulkRequestMock,
}));

const { BulkBridgeCommitError, commitBulkBridge, countPlan, isKintoneErrorResponse } = await import(
  './bulk-bridge-commit'
);

const createCondition = (overrides: Partial<PluginCondition> = {}): PluginCondition => ({
  id: 'condition-1',
  dstAppId: '2',
  dstSpaceId: null,
  isDstAppGuestSpace: false,
  srcKeyFieldCode: 'srcKey',
  dstKeyFieldCode: 'dstKey',
  bindings: [{ id: 'binding-1', type: 'field', srcFieldCode: 'name', dstFieldCode: 'name' }],
  srcQuery: '',
  dstQuery: '',
  createIfNotExists: false,
  srcConditions: [],
  triggerEvents: ['bulk'],
  processActions: [],
  processStatuses: [],
  deleteRelatedRecords: false,
  ...overrides,
});

const createPlan = (overrides: Partial<BulkBridgePlan> = {}): BulkBridgePlan => ({
  updates: [],
  creates: [],
  deleteIds: [],
  skippedCount: 0,
  skipReasons: [],
  ...overrides,
});

const manyUpdates = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    record: { name: { value: `名前${i}` } },
  }));

const manyCreates = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    key: `K${i}`,
    record: { name: { value: `名前${i}` } },
  }));

const manyIds = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const noopProgress = () => undefined;

/** 送信に失敗したときのエラーを受け取ります */
const commitAndCatch = async (plan: BulkBridgePlan) => {
  const error = await commitBulkBridge({
    condition: createCondition(),
    plan,
    onProgress: noopProgress,
  }).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(BulkBridgeCommitError);
  return error as InstanceType<typeof BulkBridgeCommitError>;
};

/** kintone が返すエラー応答(失敗した要素以外は `{}` になる) */
const kintoneError = { results: [{}, { message: 'レコードが見つかりません', code: 'GAIA_RE01' }] };

beforeEach(() => {
  bulkRequestMock.mockReset();
});

describe('countPlan', () => {
  test('計画に含まれる更新・作成・削除の件数を数える', () => {
    expect(
      countPlan(
        createPlan({ updates: manyUpdates(2), creates: manyCreates(1), deleteIds: manyIds(3) })
      )
    ).toEqual({ updated: 2, created: 1, deleted: 3 });
  });
});

describe('isKintoneErrorResponse', () => {
  test.each([
    ['バルクリクエストのエラー応答', kintoneError],
    ['単体のAPIのエラー応答', { code: 'CB_VA01', message: '入力内容が正しくありません' }],
  ])('%s は kintone のエラー応答とみなす', (_label, error) => {
    expect(isKintoneErrorResponse(error)).toBe(true);
  });

  test.each([
    ['通信エラー', new Error('network')],
    ['文字列', 'timeout'],
    ['null', null],
  ])('%s は kintone のエラー応答とみなさない', (_label, error) => {
    expect(isKintoneErrorResponse(error)).toBe(false);
  });
});

describe('commitBulkBridge', () => {
  test('更新・作成・削除を1回のバルクリクエストにまとめる', async () => {
    bulkRequestMock.mockResolvedValue({ results: [] });

    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({
        updates: [{ id: '10', record: { name: { value: '一郎' } } }],
        creates: [{ key: 'B', record: { name: { value: '二郎' } } }],
        deleteIds: [30],
      }),
      onProgress: noopProgress,
    });

    expect(bulkRequestMock).toHaveBeenCalledTimes(1);
    expect(bulkRequestMock.mock.calls[0]?.[0].requests).toEqual([
      {
        type: 'updateAllRecords',
        params: { app: '2', records: [{ id: '10', record: { name: { value: '一郎' } } }] },
      },
      { type: 'addAllRecords', params: { app: '2', records: [{ name: { value: '二郎' } }] } },
      { type: 'deleteRecords', params: { app: '2', ids: [30] } },
    ]);
  });

  test('1回のバルクリクエストは、kintoneの上限(20リクエスト×100件)を超えないよう分割する', async () => {
    bulkRequestMock.mockResolvedValue({ results: [] });

    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({ updates: manyUpdates(2050) }),
      onProgress: noopProgress,
    });

    expect(bulkRequestMock).toHaveBeenCalledTimes(2);
    const [first, second] = bulkRequestMock.mock.calls.map(([params]) => params.requests);
    expect(first).toHaveLength(20);
    expect(first[0].params.records).toHaveLength(100);
    expect(second).toHaveLength(1);
    expect(second[0].params.records).toHaveLength(50);
  });

  test('ライブラリの内部で別の単位に分割されないよう、上限を明示して渡す', async () => {
    bulkRequestMock.mockResolvedValue({ results: [] });

    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({ updates: manyUpdates(1) }),
      onProgress: noopProgress,
    });

    expect(bulkRequestMock.mock.calls[0]?.[0].limit).toBe(20);
  });

  test('作成・削除も100件ごとのリクエストに分割する', async () => {
    bulkRequestMock.mockResolvedValue({ results: [] });

    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({ creates: manyCreates(150), deleteIds: manyIds(250) }),
      onProgress: noopProgress,
    });

    const requests = bulkRequestMock.mock.calls[0]?.[0].requests;
    expect(requests.map((r: { type: string }) => r.type)).toEqual([
      'addAllRecords',
      'addAllRecords',
      'deleteRecords',
      'deleteRecords',
      'deleteRecords',
    ]);
    expect(requests[1].params.records).toHaveLength(50);
    expect(requests[4].params.ids).toHaveLength(50);
  });

  test('反映済みのレコード件数を進捗として通知する', async () => {
    bulkRequestMock.mockResolvedValue({ results: [] });
    const onProgress = vi.fn();

    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({ updates: manyUpdates(2050) }),
      onProgress,
    });

    expect(onProgress.mock.calls).toEqual([
      [2000, 2050],
      [2050, 2050],
    ]);
  });

  test('途中で失敗した場合は、反映済みと未反映の件数を持つエラーを投げる', async () => {
    bulkRequestMock.mockResolvedValueOnce({ results: [] }).mockRejectedValueOnce(kintoneError);

    // 更新2050件(21リクエスト) + 作成1件 = 22リクエスト。
    // 1回目(更新2000件)は反映され、2回目(更新50件 + 作成1件)は失敗してロールバックされる
    const error = await commitAndCatch(
      createPlan({ updates: manyUpdates(2050), creates: manyCreates(1) })
    );

    expect(error.applied).toEqual({ updated: 2000, created: 0, deleted: 0 });
    expect(error.pending).toEqual({ updated: 50, created: 1, deleted: 0 });
    expect(error.originalError).toBe(kintoneError);
    expect(error.isRolledBack).toBe(true);
  });

  test('3回目で失敗した場合は、2回目までの種類ごとの件数を反映済みとして数える', async () => {
    bulkRequestMock
      .mockResolvedValueOnce({ results: [] })
      .mockResolvedValueOnce({ results: [] })
      .mockRejectedValueOnce(kintoneError);

    // 更新1950件(20リクエスト)、作成2100件(21リクエスト) = 41リクエスト
    // 1回目: 更新1950件 / 2回目: 作成2000件 / 3回目: 作成100件(失敗)
    const error = await commitAndCatch(
      createPlan({ updates: manyUpdates(1950), creates: manyCreates(2100) })
    );

    expect(bulkRequestMock).toHaveBeenCalledTimes(3);
    expect(error.applied).toEqual({ updated: 1950, created: 2000, deleted: 0 });
    expect(error.pending).toEqual({ updated: 0, created: 100, deleted: 0 });
  });

  test('最初のリクエストで失敗した場合は、反映済みの件数が0になる', async () => {
    bulkRequestMock.mockRejectedValueOnce(kintoneError);

    const error = await commitAndCatch(createPlan({ deleteIds: manyIds(3) }));

    expect(error.applied).toEqual({ updated: 0, created: 0, deleted: 0 });
    expect(error.pending).toEqual({ updated: 0, created: 0, deleted: 3 });
  });

  test('kintone のエラー応答が得られなかった場合は、ロールバックされたとはみなさない', async () => {
    bulkRequestMock.mockRejectedValueOnce(new Error('network'));

    const error = await commitAndCatch(createPlan({ deleteIds: manyIds(3) }));

    expect(error.isRolledBack).toBe(false);
  });

  test('送信する内容がない場合はリクエストを発行しない', async () => {
    await commitBulkBridge({
      condition: createCondition(),
      plan: createPlan({ skippedCount: 3 }),
      onProgress: noopProgress,
    });

    expect(bulkRequestMock).not.toHaveBeenCalled();
  });
});
