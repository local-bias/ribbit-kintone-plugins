import 'fake-indexeddb/auto';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@/lib/store';
import {
  beginRecordCacheWriteThrough,
  buildJoinConfigHash,
  buildSmartViewConfigHash,
  CACHE_ENVELOPE_VERSION,
  type CacheEnvelope,
  invalidateRecordCache,
  isRecordCachePersistenceAvailable,
  loadRecordCacheEnvelope,
  saveRecordCacheEnvelope,
  stopRecordCacheWriteThrough,
} from './cache-controller';
import { allTableRowsAtom } from './states/records';
import type { TableRow } from './static';

const makeRecord = (id: string, updatedAt: string): kintoneAPI.RecordData => ({
  $id: { type: '__ID__', value: id },
  更新日時: { type: 'UPDATED_TIME', value: updatedAt },
});

const makeTableRow = (id: string, updatedAt: string): TableRow => ({
  record: makeRecord(id, updatedAt),
  __quickSearch: '',
  joined: {},
});

const buildEnvelope = (overrides: Partial<CacheEnvelope> = {}): CacheEnvelope => ({
  version: CACHE_ENVELOPE_VERSION,
  savedAt: Date.now(),
  configHash: 'hash-a',
  maxUpdatedTime: '2026-07-01T00:00:00Z',
  updatedFieldCode: '更新日時',
  count: 1,
  records: [makeRecord('1', '2026-07-01T00:00:00Z')],
  ...overrides,
});

beforeEach(() => {
  // fake-indexeddbはプロセス内で永続化されるため、テスト毎にDBを作り直す
  globalThis.indexedDB = new IDBFactory();
  store.set(allTableRowsAtom, []);
});

describe('buildSmartViewConfigHash', () => {
  it('フィールドの並び順が異なっても同じハッシュになる', () => {
    const base = {
      appId: '1',
      guestSpaceId: undefined,
      queryCondition: '',
      appModifiedAt: '2026-07-01T00:00:00Z',
    };
    const hashA = buildSmartViewConfigHash({ ...base, fields: ['a', 'b'] });
    const hashB = buildSmartViewConfigHash({ ...base, fields: ['b', 'a'] });
    expect(hashA).toBe(hashB);
  });

  it('fieldsがundefined(全フィールド取得モード)の場合、配列指定時と異なるハッシュになる', () => {
    const base = {
      appId: '1',
      guestSpaceId: undefined,
      queryCondition: '',
      appModifiedAt: '2026-07-01T00:00:00Z',
    };
    const hashAll = buildSmartViewConfigHash({ ...base, fields: undefined });
    const hashSome = buildSmartViewConfigHash({ ...base, fields: ['a'] });
    expect(hashAll).not.toBe(hashSome);
  });

  it('queryConditionが異なれば異なるハッシュになる', () => {
    const base = {
      appId: '1',
      guestSpaceId: undefined,
      fields: ['a'],
      appModifiedAt: '2026-07-01T00:00:00Z',
    };
    const hashA = buildSmartViewConfigHash({ ...base, queryCondition: '' });
    const hashB = buildSmartViewConfigHash({ ...base, queryCondition: 'ステータス = "完了"' });
    expect(hashA).not.toBe(hashB);
  });

  it('appIdが異なれば異なるハッシュになる(アプリ間でキャッシュを共有しない)', () => {
    const base = {
      guestSpaceId: undefined,
      queryCondition: '',
      fields: ['a'],
      appModifiedAt: '2026-07-01T00:00:00Z',
    };
    const hashA = buildSmartViewConfigHash({ ...base, appId: '1' });
    const hashB = buildSmartViewConfigHash({ ...base, appId: '2' });
    expect(hashA).not.toBe(hashB);
  });
  it('アプリの更新日時が異なれば異なるハッシュになる(フィールド・権限などアプリ設定の変更でキャッシュを失効させる)', () => {
    const base = { appId: '1', guestSpaceId: undefined, queryCondition: '', fields: ['a'] };
    const hashA = buildSmartViewConfigHash({ ...base, appModifiedAt: '2026-07-01T00:00:00Z' });
    const hashB = buildSmartViewConfigHash({ ...base, appModifiedAt: '2026-07-02T00:00:00Z' });
    expect(hashA).not.toBe(hashB);
  });
});

describe('buildJoinConfigHash', () => {
  it('結合先アプリの更新日時が異なれば異なるハッシュになる', () => {
    const base = {
      dstAppId: '2',
      dstGuestSpaceId: undefined,
      dstKeyFieldCode: 'key',
      fields: ['$id', 'key'],
      keyValues: ['a', 'b'],
    };
    const hashA = buildJoinConfigHash({ ...base, dstAppModifiedAt: '2026-07-01T00:00:00Z' });
    const hashB = buildJoinConfigHash({ ...base, dstAppModifiedAt: '2026-07-02T00:00:00Z' });
    expect(hashA).not.toBe(hashB);
  });
});

describe('loadRecordCacheEnvelope / saveRecordCacheEnvelope', () => {
  it('保存したエンベロープをそのまま読み出せる', async () => {
    const envelope = buildEnvelope();
    await saveRecordCacheEnvelope({ appId: '1', conditionId: 'cond-1', envelope });

    const loaded = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-1',
      expectedConfigHash: envelope.configHash,
    });

    expect(loaded).toEqual(envelope);
  });

  it('アプリが異なればキャッシュが衝突しない', async () => {
    const envelopeA = buildEnvelope({ configHash: 'hash-a' });
    const envelopeB = buildEnvelope({ configHash: 'hash-b', records: [] });

    await saveRecordCacheEnvelope({ appId: '1', conditionId: 'cond-1', envelope: envelopeA });
    await saveRecordCacheEnvelope({ appId: '2', conditionId: 'cond-1', envelope: envelopeB });

    const loadedA = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-1',
      expectedConfigHash: 'hash-a',
    });
    const loadedB = await loadRecordCacheEnvelope({
      appId: '2',
      conditionId: 'cond-1',
      expectedConfigHash: 'hash-b',
    });

    expect(loadedA?.records).toHaveLength(1);
    expect(loadedB?.records).toHaveLength(0);
  });

  it('ログインユーザーが異なればキーが衝突しない(共有PCでの他ユーザーへのデータ漏洩防止)', async () => {
    const getLoginUserSpy = vi.spyOn(globalThis.kintone, 'getLoginUser');

    getLoginUserSpy.mockReturnValue({
      code: 'user-a',
      id: 'user-a-id',
      language: 'ja',
    } as ReturnType<typeof kintone.getLoginUser>);
    await saveRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-shared',
      envelope: buildEnvelope(),
    });

    getLoginUserSpy.mockReturnValue({
      code: 'user-b',
      id: 'user-b-id',
      language: 'ja',
    } as ReturnType<typeof kintone.getLoginUser>);

    const loadedByUserB = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-shared',
      expectedConfigHash: buildEnvelope().configHash,
    });
    expect(loadedByUserB).toBeNull();

    getLoginUserSpy.mockRestore();
  });
});

describe('invalidateRecordCache', () => {
  it('保存済みのエンベロープを削除する(一括更新の直後に古いキャッシュを残さない)', async () => {
    const envelope = buildEnvelope();
    await saveRecordCacheEnvelope({ appId: '1', conditionId: 'cond-1', envelope });

    await invalidateRecordCache({ appId: '1', conditionId: 'cond-1' });

    const loaded = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-1',
      expectedConfigHash: envelope.configHash,
    });
    expect(loaded).toBeNull();
  });
});

describe('beginRecordCacheWriteThrough', () => {
  it('allTableRowsAtomの変更をデバウンスしてキャッシュへ書き戻す', async () => {
    beginRecordCacheWriteThrough({
      appId: '1',
      conditionId: 'cond-writethrough',
      configHash: 'hash-a',
      updatedFieldCode: '更新日時',
      syncState: {
        maxUpdatedTime: '2026-07-01T00:00:00Z',
        syncStartedAt: 1000,
        baselineFetchedAt: 500,
        syncWatermark: '2026-06-30T23:59:00Z',
      },
      debounceMs: 10,
    });

    store.set(allTableRowsAtom, [makeTableRow('1', '2026-07-01T00:00:00Z')]);
    // デバウンス中に連続更新があっても最後の状態だけが保存される
    store.set(allTableRowsAtom, [
      makeTableRow('1', '2026-07-01T00:00:00Z'),
      makeTableRow('2', '2026-08-01T00:00:00Z'),
    ]);

    await new Promise((resolve) => setTimeout(resolve, 50));

    const loaded = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-writethrough',
      expectedConfigHash: 'hash-a',
    });

    expect(loaded?.count).toBe(2);
    // 行から最大更新日時を計算し直すと、自分のインライン編集(2026-08-01)より前に
    // 他ユーザーが行った更新を次回の差分取得で取りこぼすため、同期時点の値を引き継ぐ
    expect(loaded?.maxUpdatedTime).toBe('2026-07-01T00:00:00Z');
    expect(loaded?.syncStartedAt).toBe(1000);
    // 書き戻しは全件取得ではないため、全件取得の時刻も引き継ぐ
    expect(loaded?.baselineFetchedAt).toBe(500);
    expect(loaded?.syncWatermark).toBe('2026-06-30T23:59:00Z');
  });

  it('stopRecordCacheWriteThrough呼び出し後は、別ビューの更新が前のビューのキャッシュへ書き戻されない', async () => {
    // ビューA: キャッシュ有効でwrite-through購読を開始
    beginRecordCacheWriteThrough({
      appId: '1',
      conditionId: 'cond-view-a',
      configHash: 'hash-a',
      updatedFieldCode: '更新日時',
      syncState: {
        maxUpdatedTime: '2026-07-01T00:00:00Z',
        syncStartedAt: 1000,
        baselineFetchedAt: 500,
        syncWatermark: '2026-06-30T23:59:00Z',
      },
      debounceMs: 10,
    });

    // ビューAで一度保存しておく(ビューBの操作で上書きされないことを確認するため)
    store.set(allTableRowsAtom, [makeTableRow('1', '2026-07-01T00:00:00Z')]);
    await new Promise((resolve) => setTimeout(resolve, 50));

    // ビューBへ遷移: initializeRecordsの冒頭相当の処理としてstopRecordCacheWriteThroughを呼ぶ
    stopRecordCacheWriteThrough();

    // ビューB(キャッシュ無効)がallTableRowsAtomを更新しても、
    // ビューAの購読は既に停止しているため書き戻されないはず
    store.set(allTableRowsAtom, [makeTableRow('99', '2026-09-01T00:00:00Z')]);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const loaded = await loadRecordCacheEnvelope({
      appId: '1',
      conditionId: 'cond-view-a',
      expectedConfigHash: 'hash-a',
    });

    // ビューAのキャッシュは、ビューBの更新で上書きされず最初の保存内容のまま
    expect(loaded?.count).toBe(1);
    expect(loaded?.maxUpdatedTime).toBe('2026-07-01T00:00:00Z');
  });
});

describe('quota超過時の挙動', () => {
  // このシナリオはモジュール内部の永続化無効化フラグを恒久的に立てるため、
  // ファイル内で最後に実行する
  it('put失敗時は例外を投げず永続化を無効化する', async () => {
    const quotaError = new DOMException('quota exceeded', 'QuotaExceededError');
    const putSpy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw quotaError;
    });

    await expect(
      saveRecordCacheEnvelope({ appId: '1', conditionId: 'cond-quota', envelope: buildEnvelope() })
    ).resolves.toBeUndefined();

    putSpy.mockRestore();
    expect(isRecordCachePersistenceAvailable()).toBe(false);
  });
});
