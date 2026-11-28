import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getNewCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import type { CacheEnvelope } from './cache-controller';

const { revalidateCacheMock, saveRecordCacheEnvelopeMock, loadRecordCacheEnvelopeMock } =
  vi.hoisted(() => ({
    revalidateCacheMock: vi.fn(),
    saveRecordCacheEnvelopeMock: vi.fn(async () => undefined),
    loadRecordCacheEnvelopeMock: vi.fn(),
  }));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getQuery: () => '',
  getAllRecordsWithId: vi.fn(async () => []),
}));

const { yieldToMainMock } = vi.hoisted(() => ({
  yieldToMainMock: vi.fn(async () => {}),
}));

// 塊の間でメインスレッドを空けたことを確かめるため、呼び出しを記録する
vi.mock('./lib/yield-to-main', () => ({ yieldToMain: yieldToMainMock }));

vi.mock('./ensure-field-properties', () => ({
  ensureFieldProperties: vi.fn(async () => ({})),
}));

vi.mock('./cache-controller', () => ({
  CACHE_ENVELOPE_VERSION: 1,
  beginRecordCacheWriteThrough: vi.fn(),
  buildSmartViewConfigHash: () => 'hash',
  fetchSyncWatermark: vi.fn(),
  findUpdatedTimeFieldCode: () => '更新日時',
  getAppModifiedAt: vi.fn(async () => '2026-01-01T00:00:00Z'),
  getMaxUpdatedTime: vi.fn(),
  isBaselineExpired: () => false,
  isRecordCachePersistenceAvailable: () => true,
  loadRecordCacheEnvelope: loadRecordCacheEnvelopeMock,
  revalidateCache: revalidateCacheMock,
  saveRecordCacheEnvelope: saveRecordCacheEnvelopeMock,
  shouldPersistUnchangedEnvelope: () => false,
  stopRecordCacheWriteThrough: vi.fn(),
}));

const { store } = await import('@/lib/store');
const { errorAtom, pluginConditionAtom } = await import('./states/plugin');
const { cacheStaleAtom } = await import('./states/cache');
const { allTableRowsAtom, areAllRecordsReadyAtom, recordsRevalidatingCountAtom } = await import(
  './states/records'
);
const { loadingAtom } = await import('./states/ui');
const { beginRecordCacheWriteThrough, fetchSyncWatermark, getAppModifiedAt } = await import(
  './cache-controller'
);
const { getAllRecordsWithId } = await import('@konomi-app/kintone-utilities');
const { CACHE_HYDRATION_CHUNK_SIZE, initializeRecords } = await import('./initialize-records');

const buildRecord = (id: string, status: string): kintoneAPI.RecordData => ({
  $id: { type: '__ID__', value: id },
  status: { type: 'SINGLE_LINE_TEXT', value: status },
  更新日時: { type: 'UPDATED_TIME', value: '2026-01-01T00:00:00Z' },
});

const buildEnvelope = (records: kintoneAPI.RecordData[]): CacheEnvelope =>
  ({
    version: 1,
    savedAt: 0,
    configHash: 'hash',
    maxUpdatedTime: '2026-01-01T00:00:00Z',
    updatedFieldCode: '更新日時',
    syncStartedAt: 0,
    baselineFetchedAt: Date.now(),
    syncWatermark: '2026-01-01T00:00:00Z',
    count: records.length,
    records,
  }) as CacheEnvelope;

const statuses = (records: kintoneAPI.RecordData[]) =>
  records.map((record) => `${record.$id?.value}:${record.status?.value}`);

describe('initializeRecords: キャッシュの再検証中の変更', () => {
  const condition: PluginCondition = {
    ...getNewCondition(),
    isRecordCacheEnabled: true,
    viewFields: [],
    extractedInputs: [],
    joinConditions: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    store.set(pluginConditionAtom, condition);
    store.set(allTableRowsAtom, []);
    loadRecordCacheEnvelopeMock.mockResolvedValue(
      buildEnvelope([buildRecord('1', '未着手'), buildRecord('2', '未着手')])
    );
  });

  test('再検証中の編集・削除を、一覧とキャッシュの保存内容の両方に残す', async () => {
    revalidateCacheMock.mockImplementationOnce(async () => {
      // 差分の取得中に、行1のインライン編集と行2の削除が一覧へ反映された
      store.set(allTableRowsAtom, (rows) =>
        rows
          .filter((row) => row.record.$id?.value !== '2')
          .map((row) =>
            row.record.$id?.value === '1' ? { ...row, record: buildRecord('1', '完了') } : row
          )
      );
      // 差分の取得は編集・削除より前だったため、結果には反映されていない
      const records = [
        buildRecord('1', '未着手'),
        buildRecord('2', '未着手'),
        buildRecord('3', '新規'),
      ];
      return {
        needsFullRefetch: false,
        unchanged: false,
        records,
        envelope: buildEnvelope(records),
      };
    });

    await initializeRecords(condition);

    expect(statuses(store.get(allTableRowsAtom).map((row) => row.record))).toEqual([
      '1:完了',
      '3:新規',
    ]);
    const [[{ envelope }]] = saveRecordCacheEnvelopeMock.mock.calls as unknown as [
      [{ envelope: CacheEnvelope }],
    ];
    expect(statuses(envelope.records)).toEqual(['1:完了', '3:新規']);
    expect(envelope.count).toBe(2);
  });

  test('再検証の結果に変化が無くても、再検証中の変更があればキャッシュに保存する', async () => {
    revalidateCacheMock.mockImplementationOnce(async () => {
      store.set(allTableRowsAtom, (rows) => rows.slice(1));
      const records = [buildRecord('1', '未着手'), buildRecord('2', '未着手')];
      return {
        needsFullRefetch: false,
        unchanged: true,
        records,
        envelope: buildEnvelope(records),
      };
    });

    await initializeRecords(condition);

    expect(statuses(store.get(allTableRowsAtom).map((row) => row.record))).toEqual(['2:未着手']);
    const [[{ envelope }]] = saveRecordCacheEnvelopeMock.mock.calls as unknown as [
      [{ envelope: CacheEnvelope }],
    ];
    expect(statuses(envelope.records)).toEqual(['2:未着手']);
  });

  test('再検証中に変更が無く結果にも変化が無ければ、キャッシュを保存し直さない', async () => {
    revalidateCacheMock.mockImplementationOnce(async () => {
      const records = [buildRecord('1', '未着手'), buildRecord('2', '未着手')];
      return {
        needsFullRefetch: false,
        unchanged: true,
        records,
        envelope: buildEnvelope(records),
      };
    });

    await initializeRecords(condition);

    expect(saveRecordCacheEnvelopeMock).not.toHaveBeenCalled();
  });
});

describe('initializeRecords: キャッシュからの表示を塊ごとに変換する', () => {
  const condition: PluginCondition = {
    ...getNewCondition(),
    isRecordCacheEnabled: true,
    viewFields: [],
    extractedInputs: [],
    joinConditions: [],
  };
  const TOTAL = CACHE_HYDRATION_CHUNK_SIZE * 2 + 10;
  const buildRecords = (count: number, prefix = '') =>
    Array.from({ length: count }, (_, i) => buildRecord(`${prefix}${i + 1}`, '未着手'));
  const cachedRecords = buildRecords(TOTAL);
  const unchangedResult = (records: kintoneAPI.RecordData[] = cachedRecords) => ({
    needsFullRefetch: false,
    unchanged: true,
    records,
    envelope: buildEnvelope(records),
  });
  const displayedStatuses = () => statuses(store.get(allTableRowsAtom).map((row) => row.record));

  /** 一覧の行の変化を記録する */
  const recordSnapshots = () => {
    const snapshots: { length: number; ready: boolean }[] = [];
    const unsubscribe = store.sub(allTableRowsAtom, () => {
      snapshots.push({
        length: store.get(allTableRowsAtom).length,
        ready: store.get(areAllRecordsReadyAtom('1')),
      });
    });
    return { snapshots, unsubscribe };
  };

  /** 一覧の行が指定した件数になった時点で、一度だけ処理を割り込ませる */
  const onceRowsReach = (length: number, callback: () => void) => {
    let done = false;
    return store.sub(allTableRowsAtom, () => {
      if (!done && store.get(allTableRowsAtom).length === length) {
        done = true;
        callback();
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    store.set(pluginConditionAtom, condition);
    store.set(allTableRowsAtom, []);
    store.set(areAllRecordsReadyAtom('1'), false);
    loadRecordCacheEnvelopeMock.mockResolvedValue(buildEnvelope(cachedRecords));
  });

  afterEach(() => {
    revalidateCacheMock.mockReset();
    loadRecordCacheEnvelopeMock.mockReset();
  });

  test('塊ごとに一覧へ追記し、全件そろうまでは全件の取得を完了扱いにしない', async () => {
    revalidateCacheMock.mockResolvedValueOnce(unchangedResult());
    // 同じアプリの前のビューで、全件の取得が完了していた
    store.set(areAllRecordsReadyAtom('1'), true);
    const { snapshots, unsubscribe } = recordSnapshots();

    await initializeRecords(condition);
    unsubscribe();

    expect(snapshots).toEqual([
      { length: CACHE_HYDRATION_CHUNK_SIZE, ready: false },
      { length: CACHE_HYDRATION_CHUNK_SIZE * 2, ready: false },
      { length: TOTAL, ready: false },
    ]);
    expect(store.get(areAllRecordsReadyAtom('1'))).toBe(true);
    expect(store.get(allTableRowsAtom).map((row) => row.record)).toEqual(cachedRecords);
    expect(revalidateCacheMock).toHaveBeenCalledTimes(1);
    // 変換中に変更が無く、結果にも変化が無ければ保存し直さない
    expect(saveRecordCacheEnvelopeMock).not.toHaveBeenCalled();
  });

  test('塊の間でメインスレッドを空ける', async () => {
    revalidateCacheMock.mockResolvedValueOnce(unchangedResult());
    const lengthsWhenYielded: number[] = [];
    yieldToMainMock.mockImplementation(async () => {
      lengthsWhenYielded.push(store.get(allTableRowsAtom).length);
    });

    try {
      await initializeRecords(condition);
    } finally {
      yieldToMainMock.mockImplementation(async () => {});
    }

    expect(lengthsWhenYielded).toEqual([
      CACHE_HYDRATION_CHUNK_SIZE,
      CACHE_HYDRATION_CHUNK_SIZE * 2,
    ]);
  });

  test.each([
    ['0件', 0],
    ['ちょうど1塊', CACHE_HYDRATION_CHUNK_SIZE],
    ['ちょうど2塊', CACHE_HYDRATION_CHUNK_SIZE * 2],
  ])('キャッシュが%sの場合も、全件を表示し、変更が無ければ保存し直さない', async (_, count) => {
    const records = buildRecords(count);
    loadRecordCacheEnvelopeMock.mockResolvedValue(buildEnvelope(records));
    revalidateCacheMock.mockResolvedValueOnce(unchangedResult(records));

    await initializeRecords(condition);

    expect(store.get(allTableRowsAtom).map((row) => row.record)).toEqual(records);
    expect(store.get(areAllRecordsReadyAtom('1'))).toBe(true);
    expect(saveRecordCacheEnvelopeMock).not.toHaveBeenCalled();
  });

  /** 最初の塊が表示された後、残りの変換中に編集(1)・削除(2)・新規追加が行われる */
  const changeDuringHydration = () =>
    onceRowsReach(CACHE_HYDRATION_CHUNK_SIZE, () => {
      store.set(allTableRowsAtom, (rows) => [
        { record: buildRecord('new', '新規'), __quickSearch: '', joined: {} },
        ...rows
          .filter((row) => row.record.$id?.value !== '2')
          .map((row) =>
            row.record.$id?.value === '1' ? { ...row, record: buildRecord('1', '完了') } : row
          ),
      ]);
    });

  test('変換中の編集・削除・新規追加は、再検証の結果に変化が無くても残し、キャッシュにも保存する', async () => {
    revalidateCacheMock.mockResolvedValueOnce(unchangedResult());
    const unsubscribe = changeDuringHydration();

    await initializeRecords(condition);
    unsubscribe();

    const result = displayedStatuses();
    expect(result.slice(0, 3)).toEqual(['new:新規', '1:完了', '3:未着手']);
    expect(result).toHaveLength(TOTAL);
    expect(result).not.toContain('2:未着手');
    const [[{ envelope }]] = saveRecordCacheEnvelopeMock.mock.calls as unknown as [
      [{ envelope: CacheEnvelope }],
    ];
    expect(statuses(envelope.records).slice(0, 2)).toEqual(['new:新規', '1:完了']);
    expect(envelope.count).toBe(TOTAL);
  });

  test('変換中の編集・削除・新規追加は、再検証の結果に変化があっても上書きされない', async () => {
    // 再検証の結果: 行3が他のユーザーに更新され、行2は(この画面で削除する前の)キャッシュのまま
    const revalidated = cachedRecords.map((record) =>
      record.$id?.value === '3' ? buildRecord('3', '他のユーザーが更新') : record
    );
    revalidateCacheMock.mockResolvedValueOnce({
      needsFullRefetch: false,
      unchanged: false,
      records: revalidated,
      envelope: buildEnvelope(revalidated),
    });
    const unsubscribe = changeDuringHydration();

    await initializeRecords(condition);
    unsubscribe();

    const result = displayedStatuses();
    expect(result.slice(0, 3)).toEqual(['new:新規', '1:完了', '3:他のユーザーが更新']);
    expect(result).not.toContain('2:未着手');
    expect(result).toHaveLength(TOTAL);
  });

  test('変換の後、再検証中の編集は、再検証の結果に上書きされない', async () => {
    revalidateCacheMock.mockImplementationOnce(async () => {
      store.set(allTableRowsAtom, (rows) =>
        rows.map((row) =>
          row.record.$id?.value === '1' ? { ...row, record: buildRecord('1', '完了') } : row
        )
      );
      const records = cachedRecords.map((record) =>
        record.$id?.value === '3' ? buildRecord('3', '他のユーザーが更新') : record
      );
      return {
        needsFullRefetch: false,
        unchanged: false,
        records,
        envelope: buildEnvelope(records),
      };
    });

    await initializeRecords(condition);

    const result = displayedStatuses();
    expect(result.slice(0, 3)).toEqual(['1:完了', '2:未着手', '3:他のユーザーが更新']);
    expect(result).toHaveLength(TOTAL);
  });

  const nextCondition = { ...condition, id: 'next-view' };
  const nextRecords = [buildRecord('100', '次のビュー')];

  test('変換中に別のビューの表示が始まった場合は、前の変換を打ち切る', async () => {
    loadRecordCacheEnvelopeMock
      .mockResolvedValueOnce(buildEnvelope(cachedRecords))
      .mockResolvedValueOnce(buildEnvelope(nextRecords));
    revalidateCacheMock.mockResolvedValue(unchangedResult(nextRecords));
    let next: Promise<void> | null = null;
    const unsubscribe = onceRowsReach(CACHE_HYDRATION_CHUNK_SIZE, () => {
      next = initializeRecords(nextCondition);
    });

    await initializeRecords(condition);
    await next;
    unsubscribe();

    expect(displayedStatuses()).toEqual(['100:次のビュー']);
    expect(store.get(areAllRecordsReadyAtom('1'))).toBe(true);
    expect(revalidateCacheMock).toHaveBeenCalledTimes(1);
    expect(store.get(loadingAtom)).toBe(false);
  });

  test('先に始めた初期化のキャッシュの読み込みが遅れて終わっても、後の表示を上書きしない', async () => {
    let resolveFirstLoad!: (envelope: CacheEnvelope) => void;
    loadRecordCacheEnvelopeMock
      .mockReturnValueOnce(
        new Promise<CacheEnvelope>((resolve) => {
          resolveFirstLoad = resolve;
        })
      )
      .mockResolvedValueOnce(buildEnvelope(nextRecords));
    revalidateCacheMock.mockResolvedValue(unchangedResult(nextRecords));

    const first = initializeRecords(condition);
    await initializeRecords(nextCondition);
    resolveFirstLoad(buildEnvelope(buildRecords(10)));
    await first;

    expect(displayedStatuses()).toEqual(['100:次のビュー']);
    expect(store.get(areAllRecordsReadyAtom('1'))).toBe(true);
    expect(revalidateCacheMock).toHaveBeenCalledTimes(1);
    expect(beginRecordCacheWriteThrough).toHaveBeenCalledTimes(1);
    expect(vi.mocked(beginRecordCacheWriteThrough).mock.calls[0]?.[0]).toMatchObject({
      conditionId: 'next-view',
    });
    expect(store.get(loadingAtom)).toBe(false);
  });

  test('先に始めた初期化の再検証が遅れて終わっても、後の表示とキャッシュの書き戻しを上書きしない', async () => {
    let resolveFirstRevalidation!: (result: ReturnType<typeof unchangedResult>) => void;
    loadRecordCacheEnvelopeMock
      .mockResolvedValueOnce(buildEnvelope(buildRecords(10)))
      .mockResolvedValueOnce(buildEnvelope(nextRecords));
    revalidateCacheMock
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirstRevalidation = resolve;
        })
      )
      .mockResolvedValueOnce(unchangedResult(nextRecords));

    const first = initializeRecords(condition);
    await vi.waitFor(() => expect(revalidateCacheMock).toHaveBeenCalledTimes(1));
    await initializeRecords(nextCondition);
    const firstRevalidated = buildRecords(10, 'old-');
    resolveFirstRevalidation({
      needsFullRefetch: false,
      unchanged: false,
      records: firstRevalidated,
      envelope: buildEnvelope(firstRevalidated),
    });
    await first;

    expect(displayedStatuses()).toEqual(['100:次のビュー']);
    expect(beginRecordCacheWriteThrough).toHaveBeenCalledTimes(1);
    expect(vi.mocked(beginRecordCacheWriteThrough).mock.calls[0]?.[0]).toMatchObject({
      conditionId: 'next-view',
    });
    expect(saveRecordCacheEnvelopeMock).not.toHaveBeenCalled();
    expect(store.get(recordsRevalidatingCountAtom)).toBe(0);
    expect(store.get(loadingAtom)).toBe(false);
  });
  test('先に始めた初期化が遅れて失敗しても、後のビューを「古い」・エラーの状態にしない', async () => {
    let rejectFirstRevalidation!: (error: unknown) => void;
    let rejectFirstSecondLoad!: (error: unknown) => void;
    loadRecordCacheEnvelopeMock
      .mockResolvedValueOnce(buildEnvelope(buildRecords(10)))
      .mockResolvedValueOnce(buildEnvelope(nextRecords))
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          rejectFirstSecondLoad = reject;
        })
      )
      .mockResolvedValueOnce(buildEnvelope(nextRecords));
    revalidateCacheMock
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          rejectFirstRevalidation = reject;
        })
      )
      .mockResolvedValue(unchangedResult(nextRecords));
    store.set(errorAtom, null);

    // 再検証の失敗
    const first = initializeRecords(condition);
    await vi.waitFor(() => expect(revalidateCacheMock).toHaveBeenCalledTimes(1));
    await initializeRecords(nextCondition);
    rejectFirstRevalidation(new Error('network error'));
    await first;

    expect(store.get(cacheStaleAtom)).toBe(false);

    // 再検証より前の処理の失敗
    const third = initializeRecords(condition);
    await initializeRecords(nextCondition);
    rejectFirstSecondLoad(new Error('idb error'));
    await expect(third).rejects.toThrow('idb error');

    expect(store.get(errorAtom)).toBeNull();
    expect(displayedStatuses()).toEqual(['100:次のビュー']);
    expect(store.get(recordsRevalidatingCountAtom)).toBe(0);
    expect(store.get(loadingAtom)).toBe(false);
  });
});

describe('initializeRecords: 全件の取得と、別のビューの表示', () => {
  const cachedCondition: PluginCondition = {
    ...getNewCondition(),
    isRecordCacheEnabled: true,
    viewFields: [],
    extractedInputs: [],
    joinConditions: [],
  };
  const uncachedCondition: PluginCondition = { ...cachedCondition, isRecordCacheEnabled: false };
  const oldRecords = [buildRecord('1', '前のビュー')];
  const nextRecords = [buildRecord('100', '次のビュー')];
  const displayedStatuses = () => statuses(store.get(allTableRowsAtom).map((row) => row.record));

  type FetchParams = { onStep?: (params: { incremental: kintoneAPI.RecordData[] }) => void };
  /** 全件の取得を、呼び出し側が終わらせるまで待たせる */
  const deferFetch = (records: kintoneAPI.RecordData[]) => {
    let finish!: () => void;
    vi.mocked(getAllRecordsWithId).mockImplementationOnce((async ({ onStep }: FetchParams) => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      onStep?.({ incremental: records });
      return records;
    }) as never);
    return () => finish();
  };

  beforeEach(() => {
    vi.clearAllMocks();
    store.set(allTableRowsAtom, []);
    store.set(areAllRecordsReadyAtom('1'), false);
    // キャッシュが無い
    loadRecordCacheEnvelopeMock.mockResolvedValue(null);
    vi.mocked(fetchSyncWatermark).mockResolvedValue('2026-01-01T00:00:00Z' as never);
  });

  afterEach(() => {
    vi.mocked(getAllRecordsWithId).mockReset();
    vi.mocked(fetchSyncWatermark).mockReset();
    vi.mocked(getAppModifiedAt).mockReset();
    vi.mocked(getAppModifiedAt).mockResolvedValue('2026-01-01T00:00:00Z');
    revalidateCacheMock.mockReset();
    loadRecordCacheEnvelopeMock.mockReset();
  });

  test.each([
    ['キャッシュが無い場合', cachedCondition],
    ['キャッシュを使わない場合', uncachedCondition],
  ])(
    '%s、先に始めた全件の取得が遅れて終わっても、後のビューの行・完了状態に書き込まない',
    async (_, condition) => {
      store.set(pluginConditionAtom, condition);
      const finishFirst = deferFetch(oldRecords);
      const finishNext = deferFetch(nextRecords);

      const first = initializeRecords(condition);
      await vi.waitFor(() => expect(getAllRecordsWithId).toHaveBeenCalledTimes(1));
      const next = initializeRecords({ ...condition, id: 'next-view' });
      await vi.waitFor(() => expect(getAllRecordsWithId).toHaveBeenCalledTimes(2));

      finishFirst();
      await first;

      expect(store.get(allTableRowsAtom)).toEqual([]);
      expect(store.get(areAllRecordsReadyAtom('1'))).toBe(false);

      finishNext();
      await next;

      expect(displayedStatuses()).toEqual(['100:次のビュー']);
      expect(store.get(areAllRecordsReadyAtom('1'))).toBe(true);
      expect(store.get(loadingAtom)).toBe(false);
    }
  );

  test('基準時刻の取得中に別のビューの表示が始まった場合は、前のビューの全件の取得を始めない', async () => {
    store.set(pluginConditionAtom, cachedCondition);
    let resolveFirstWatermark!: (watermark: string) => void;
    vi.mocked(fetchSyncWatermark)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirstWatermark = resolve;
        }) as never
      )
      .mockResolvedValue('2026-01-01T00:00:00Z' as never);
    vi.mocked(getAllRecordsWithId).mockResolvedValue(nextRecords as never);

    const first = initializeRecords(cachedCondition);
    await vi.waitFor(() => expect(fetchSyncWatermark).toHaveBeenCalledTimes(1));
    await initializeRecords({ ...cachedCondition, id: 'next-view' });
    resolveFirstWatermark('2026-01-01T00:00:00Z');
    await first;

    expect(getAllRecordsWithId).toHaveBeenCalledTimes(1);
  });

  test('アプリの更新日時の取得中に別のビューの表示が始まった場合は、後のビューの行をクリアしない', async () => {
    // 先に始めた初期化は、アプリの更新日時を取得できず(null)、キャッシュを使わない取得へ進む
    let resolveFirstModifiedAt!: (modifiedAt: string | null) => void;
    vi.mocked(getAppModifiedAt).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirstModifiedAt = resolve;
      })
    );
    vi.mocked(getAllRecordsWithId).mockImplementation((async ({ onStep }: FetchParams) => {
      onStep?.({ incremental: nextRecords });
      return nextRecords;
    }) as never);

    const first = initializeRecords(cachedCondition);
    await vi.waitFor(() => expect(getAppModifiedAt).toHaveBeenCalledTimes(1));
    store.set(pluginConditionAtom, uncachedCondition);
    await initializeRecords({ ...uncachedCondition, id: 'next-view' });
    resolveFirstModifiedAt(null);
    await first;

    expect(displayedStatuses()).toEqual(['100:次のビュー']);
    expect(getAllRecordsWithId).toHaveBeenCalledTimes(1);
  });

  test('キャッシュを使わない場合、前のビューの行の後ろに追記しない', async () => {
    store.set(pluginConditionAtom, uncachedCondition);
    store.set(allTableRowsAtom, [
      { record: buildRecord('1', '前のビュー'), __quickSearch: '', joined: {} },
    ]);
    store.set(areAllRecordsReadyAtom('1'), true);
    const finish = deferFetch(nextRecords);

    const initialization = initializeRecords(uncachedCondition);
    await vi.waitFor(() => expect(getAllRecordsWithId).toHaveBeenCalledTimes(1));

    // 取得中は前のビューの行を表示せず、全件の取得を完了扱いにしない
    expect(store.get(allTableRowsAtom)).toEqual([]);
    expect(store.get(areAllRecordsReadyAtom('1'))).toBe(false);

    finish();
    await initialization;

    expect(displayedStatuses()).toEqual(['100:次のビュー']);
  });

  test.each([
    [
      '成功した',
      () =>
        revalidateCacheMock.mockResolvedValueOnce({
          needsFullRefetch: false,
          unchanged: true,
          records: oldRecords,
          envelope: buildEnvelope(oldRecords),
        }),
    ],
    ['失敗した', () => revalidateCacheMock.mockRejectedValueOnce(new Error('network error'))],
  ])('再検証が%s後は、再検証中の数を戻す', async (_, arrange) => {
    store.set(pluginConditionAtom, cachedCondition);
    loadRecordCacheEnvelopeMock.mockResolvedValue(buildEnvelope(oldRecords));
    arrange();

    await initializeRecords(cachedCondition);

    expect(revalidateCacheMock).toHaveBeenCalledTimes(1);
    expect(store.get(recordsRevalidatingCountAtom)).toBe(0);
  });
});
