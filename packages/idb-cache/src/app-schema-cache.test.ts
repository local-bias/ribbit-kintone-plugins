import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createAppSchemaCache } from './app-schema-cache';
import { createIdbStore } from './idb';

const PayloadSchema = z.object({ label: z.string() });

const setupCache = () => {
  const idbStore = createIdbStore({ dbName: 'test-app-schema-db', storeName: 'cache' });
  const cache = createAppSchemaCache({ idbStore, keyPrefix: 'konomi-test-app-schema' });
  return { idbStore, cache };
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('load / save', () => {
  it('保存したpayloadを同じappModifiedAtでそのまま読み出せる', async () => {
    const { cache } = setupCache();
    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'フィールドA' },
    });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toEqual({ label: 'フィールドA' });
  });

  it('appModifiedAtが異なる場合はnullを返しエントリを削除する', async () => {
    const { idbStore, cache } = setupCache();
    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'フィールドA' },
    });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-02-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
    expect(await idbStore.get('konomi-test-app-schema:1::form-fields')).toBeUndefined();
  });

  it('kindが異なれば別のキャッシュエントリとして扱われる', async () => {
    const { cache } = setupCache();
    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'フィールド' },
    });
    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-layout',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'レイアウト' },
    });

    const fields = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });
    const layout = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-layout',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(fields).toEqual({ label: 'フィールド' });
    expect(layout).toEqual({ label: 'レイアウト' });
  });

  it('appIdが異なればキャッシュが衝突しない', async () => {
    const { cache } = setupCache();
    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'アプリ1' },
    });

    const loaded = await cache.load({
      appId: '2',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
  });

  it('存在しないキーはnullを返す', async () => {
    const { cache } = setupCache();
    const loaded = await cache.load({
      appId: '999',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });
    expect(loaded).toBeNull();
  });

  it('破損したエンベロープは無視してnullを返す', async () => {
    const { idbStore, cache } = setupCache();
    await idbStore.put('konomi-test-app-schema:1::form-fields', { not: 'an envelope' });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
  });

  it('payloadがスキーマに一致しない場合はnullを返しエントリを削除する', async () => {
    const { idbStore, cache } = setupCache();
    await idbStore.put('konomi-test-app-schema:1::form-fields', {
      version: 1,
      savedAt: Date.now(),
      appModifiedAt: '2026-01-01T00:00:00Z',
      kind: 'form-fields',
      payload: { unexpected: true },
    });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
    expect(await idbStore.get('konomi-test-app-schema:1::form-fields')).toBeUndefined();
  });

  it('TTLを超過したエントリは無視してnullを返す', async () => {
    const { idbStore, cache } = setupCache();
    await idbStore.put('konomi-test-app-schema:1::form-fields', {
      version: 1,
      savedAt: Date.now() - 25 * 60 * 60 * 1000,
      appModifiedAt: '2026-01-01T00:00:00Z',
      kind: 'form-fields',
      payload: { label: 'フィールド' },
    });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
  });
});

describe('永続化が利用できない場合', () => {
  it('保存されず、常にnullが返る', async () => {
    const { cache } = setupCache();
    cache.disablePersistence();

    await cache.save({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      appModifiedAt: '2026-01-01T00:00:00Z',
      payload: { label: 'フィールド' },
    });

    const loaded = await cache.load({
      appId: '1',
      guestSpaceId: undefined,
      kind: 'form-fields',
      schema: PayloadSchema,
      currentAppModifiedAt: '2026-01-01T00:00:00Z',
    });

    expect(loaded).toBeNull();
  });
});

describe('quota超過時の挙動', () => {
  it('save失敗時は例外を投げず、エントリを削除し永続化を無効化する', async () => {
    const { idbStore, cache } = setupCache();
    const quotaError = new DOMException('quota exceeded', 'QuotaExceededError');
    const putSpy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw quotaError;
    });

    await expect(
      cache.save({
        appId: '1',
        guestSpaceId: undefined,
        kind: 'form-fields',
        appModifiedAt: '2026-01-01T00:00:00Z',
        payload: { label: 'フィールド' },
      })
    ).resolves.toBeUndefined();

    putSpy.mockRestore();
    expect(cache.isPersistenceAvailable()).toBe(false);
    expect(await idbStore.get('konomi-test-app-schema:1::form-fields')).toBeUndefined();
  });

  it('共有PersistenceGuardを渡していればレコードキャッシュ側の無効化状態も引き継げる', async () => {
    const { createPersistenceGuard } = await import('./record-cache');
    const guard = createPersistenceGuard();
    const idbStore = createIdbStore({ dbName: 'test-app-schema-shared', storeName: 'cache' });
    const cache = createAppSchemaCache({
      idbStore,
      keyPrefix: 'konomi-test-app-schema',
      persistenceGuard: guard,
    });

    guard.disable();

    expect(cache.isPersistenceAvailable()).toBe(false);
  });
});

describe('scheduleCleanup', () => {
  it('期限切れエントリを削除し、有効なエントリは残す', async () => {
    const { idbStore, cache } = setupCache();
    await idbStore.put('konomi-test-app-schema:1::valid', {
      version: 1,
      savedAt: Date.now(),
      appModifiedAt: '2026-01-01T00:00:00Z',
      kind: 'valid',
      payload: { label: 'valid' },
    });
    await idbStore.put('konomi-test-app-schema:1::expired', {
      version: 1,
      savedAt: Date.now() - 25 * 60 * 60 * 1000,
      appModifiedAt: '2026-01-01T00:00:00Z',
      kind: 'expired',
      payload: { label: 'expired' },
    });

    cache.scheduleCleanup();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(await idbStore.get('konomi-test-app-schema:1::valid')).toBeDefined();
    expect(await idbStore.get('konomi-test-app-schema:1::expired')).toBeUndefined();
  });
});
