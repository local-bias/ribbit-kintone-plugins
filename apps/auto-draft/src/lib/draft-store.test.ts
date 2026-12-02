import 'fake-indexeddb/auto';
import { createIdbStore, createPersistenceGuard, type IdbStore } from '@repo/idb-cache';
import { describe, expect, it, vi } from 'vitest';
import { DRAFT_ENVELOPE_VERSION, type DraftEnvelope } from '@/schema/draft-envelope';
import { buildDraftKey, createDraftStore } from './draft-store';

let dbCounter = 0;

const createTestStore = () => {
  dbCounter += 1;
  const idbStore = createIdbStore({
    dbName: `auto-draft-test-db-${dbCounter}`,
    storeName: 'drafts',
  });
  const persistenceGuard = createPersistenceGuard();
  return {
    idbStore,
    persistenceGuard,
    store: createDraftStore({ idbStore, persistenceGuard }),
  };
};

const makeEnvelope = (overrides?: Partial<DraftEnvelope>): DraftEnvelope => {
  const appId = overrides?.appId ?? '10';
  const guestSpaceId = overrides?.guestSpaceId ?? '';
  const userCode = overrides?.userCode ?? 'alice';
  const mode = overrides?.mode ?? 'edit';
  const targetKey = overrides?.targetKey ?? '100';
  const key =
    overrides?.key ??
    buildDraftKey({
      appId,
      guestSpaceId,
      userCode,
      mode,
      targetKey,
    });

  return {
    version: DRAFT_ENVELOPE_VERSION,
    key,
    appId,
    guestSpaceId,
    userCode,
    mode,
    targetKey,
    recordId: mode === 'edit' ? targetKey : null,
    baseRevision: mode === 'edit' ? '3' : null,
    savedAt: overrides?.savedAt ?? 1_700_000_000_000,
    snapshotHash: overrides?.snapshotHash ?? 'hash-1',
    titlePreview: overrides?.titlePreview ?? 'テスト件名',
    changedFieldCodes: overrides?.changedFieldCodes ?? ['title'],
    fields: overrides?.fields ?? {
      title: { type: 'SINGLE_LINE_TEXT', value: 'テスト件名' },
    },
  };
};

describe('draft-store', () => {
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  it('下書きの保存・読み込み・削除ができる', async () => {
    const { store } = createTestStore();
    const envelope = makeEnvelope();

    const saveResult = await store.save({
      envelope,
      maxDraftsPerApp: 50,
      ttlMs: ONE_DAY_MS,
      now: envelope.savedAt,
    });
    expect(saveResult).toEqual({ status: 'saved', evictedCount: 0 });

    const loaded = await store.load({
      key: envelope.key,
      ttlMs: ONE_DAY_MS,
      now: envelope.savedAt + 1000,
    });
    expect(loaded).toEqual(envelope);

    await store.remove(envelope.key);
    const afterRemove = await store.load({
      key: envelope.key,
      ttlMs: ONE_DAY_MS,
      now: envelope.savedAt + 2000,
    });
    expect(afterRemove).toBeNull();
  });

  it('ユーザー・アプリ・ゲストスペース単位で下書きが厳密に分離される', async () => {
    const { store } = createTestStore();
    const now = 1_700_000_000_000;

    const aliceApp10 = makeEnvelope({
      userCode: 'alice',
      appId: '10',
      targetKey: '1',
      savedAt: now,
    });
    const bobApp10 = makeEnvelope({ userCode: 'bob', appId: '10', targetKey: '1', savedAt: now });
    const aliceApp20 = makeEnvelope({
      userCode: 'alice',
      appId: '20',
      targetKey: '1',
      savedAt: now,
    });
    const aliceGuest = makeEnvelope({
      userCode: 'alice',
      appId: '10',
      guestSpaceId: '5',
      targetKey: '1',
      savedAt: now,
    });
    // コロンを含む特殊な userCode でも別ユーザーと衝突しないこと
    const colonUser = makeEnvelope({
      userCode: 'alice:extra',
      appId: '10',
      targetKey: '1',
      savedAt: now,
    });

    for (const env of [aliceApp10, bobApp10, aliceApp20, aliceGuest, colonUser]) {
      await store.save({ envelope: env, maxDraftsPerApp: 50, ttlMs: ONE_DAY_MS, now });
    }

    const aliceList = await store.listForUserApp({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
      ttlMs: ONE_DAY_MS,
      now,
    });
    expect(aliceList).toHaveLength(1);
    expect(aliceList[0]?.key).toBe(aliceApp10.key);

    const cleared = await store.clearForUserApp({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
    });
    expect(cleared).toBe(1);

    // 別ユーザーの下書きは影響を受けない
    const bobLoaded = await store.load({ key: bobApp10.key, ttlMs: ONE_DAY_MS, now });
    expect(bobLoaded).toEqual(bobApp10);
  });

  it('TTL を超過した下書きと破損データは読み込み時に自動削除され null を返す', async () => {
    const { store, idbStore } = createTestStore();
    const now = 1_700_000_000_000;
    const envelope = makeEnvelope({ savedAt: now });

    await store.save({ envelope, maxDraftsPerApp: 50, ttlMs: ONE_DAY_MS, now });

    // 期限切れ
    const expired = await store.load({
      key: envelope.key,
      ttlMs: ONE_DAY_MS,
      now: now + ONE_DAY_MS + 1,
    });
    expect(expired).toBeNull();
    expect(await idbStore.get(envelope.key)).toBeUndefined();

    // 破損データ
    const brokenKey = buildDraftKey({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'create',
      targetKey: 'new',
    });
    await idbStore.put(brokenKey, { version: 999, broken: true });
    const loadedBroken = await store.load({ key: brokenKey, ttlMs: ONE_DAY_MS, now });
    expect(loadedBroken).toBeNull();
    expect(await idbStore.get(brokenKey)).toBeUndefined();
  });

  it('最大保持件数を超えた場合は最も古い下書きから削除され、保存直後のエントリは残る', async () => {
    const { store } = createTestStore();
    const baseTime = 1_700_000_000_000;

    const env1 = makeEnvelope({ targetKey: '1', savedAt: baseTime + 1000 });
    const env2 = makeEnvelope({ targetKey: '2', savedAt: baseTime + 2000 });
    const env3 = makeEnvelope({ targetKey: '3', savedAt: baseTime + 3000 });

    await store.save({
      envelope: env1,
      maxDraftsPerApp: 2,
      ttlMs: ONE_DAY_MS,
      now: baseTime + 1000,
    });
    await store.save({
      envelope: env2,
      maxDraftsPerApp: 2,
      ttlMs: ONE_DAY_MS,
      now: baseTime + 2000,
    });
    const thirdResult = await store.save({
      envelope: env3,
      maxDraftsPerApp: 2,
      ttlMs: ONE_DAY_MS,
      now: baseTime + 3000,
    });

    expect(thirdResult).toEqual({ status: 'saved', evictedCount: 1 });

    const remaining = await store.listForUserApp({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
      ttlMs: ONE_DAY_MS,
      now: baseTime + 3000,
    });
    expect(remaining.map((item) => item.targetKey)).toEqual(['3', '2']);
  });

  it('QuotaExceededError 発生後も閲覧・一覧・削除は継続して利用できる', async () => {
    const existingEnvelope = makeEnvelope({ targetKey: 'existing' });
    const mockIdbStore: IdbStore = {
      get: vi
        .fn()
        .mockImplementation(async (key: string) =>
          key === existingEnvelope.key ? existingEnvelope : undefined
        ),
      put: vi.fn().mockRejectedValue(new DOMException('Quota exceeded', 'QuotaExceededError')),
      delete: vi.fn().mockResolvedValue(undefined),
      getAllKeys: vi.fn().mockResolvedValue([existingEnvelope.key]),
      scheduleIdleCleanup: vi.fn(),
    };
    const guard = createPersistenceGuard();
    const store = createDraftStore({ idbStore: mockIdbStore, persistenceGuard: guard });
    const envelope = makeEnvelope();

    const first = await store.save({
      envelope,
      maxDraftsPerApp: 50,
      ttlMs: ONE_DAY_MS,
    });
    expect(first).toEqual({ status: 'quota-exceeded' });
    expect(store.isPersistenceAvailable()).toBe(false);

    // 2 回目以降の save は IDB を叩かず即座に disabled を返す
    const second = await store.save({
      envelope,
      maxDraftsPerApp: 50,
      ttlMs: ONE_DAY_MS,
    });
    expect(second).toEqual({ status: 'disabled' });
    expect(mockIdbStore.put).toHaveBeenCalledTimes(1);

    // 読み込み・一覧取得・削除は容量超過後でも動作する
    const loaded = await store.load({
      key: existingEnvelope.key,
      ttlMs: ONE_DAY_MS,
      now: existingEnvelope.savedAt + 1000,
    });
    expect(loaded).toEqual(existingEnvelope);

    const listed = await store.listForUserApp({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
      ttlMs: ONE_DAY_MS,
      now: existingEnvelope.savedAt + 1000,
    });
    expect(listed).toHaveLength(1);

    await store.remove(existingEnvelope.key);
    expect(mockIdbStore.delete).toHaveBeenCalledWith(existingEnvelope.key);

    const clearedCount = await store.clearForUserApp({
      appId: '10',
      guestSpaceId: '',
      userCode: 'alice',
    });
    expect(clearedCount).toBe(1);
  });

  it('scheduleCleanup は指定した (guestSpaceId, appId, userCode) スコープのみを掃除対象とする', () => {
    const scheduleIdleCleanup = vi.fn();
    const mockIdbStore: IdbStore = {
      get: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      getAllKeys: vi.fn(),
      scheduleIdleCleanup,
    };
    const store = createDraftStore({
      idbStore: mockIdbStore,
      persistenceGuard: createPersistenceGuard(),
    });

    store.scheduleCleanup({
      appId: '20',
      guestSpaceId: '3',
      userCode: 'bob',
      ttlMs: ONE_DAY_MS,
    });

    expect(scheduleIdleCleanup).toHaveBeenCalledTimes(1);
    const callArg = scheduleIdleCleanup.mock.calls[0]?.[0] as { keyPrefix: string };
    expect(callArg.keyPrefix).toBe('draft:v1:3:20:bob:');
  });
});
