import {
  createIdbStore,
  createPersistenceGuard,
  type IdbStore,
  isQuotaExceededError,
  joinCacheKey,
  type PersistenceGuard,
} from '@repo/idb-cache';
import { type DraftEnvelope, DraftEnvelopeV1Schema, type DraftMode } from '@/schema/draft-envelope';

export const DRAFT_DB_NAME = 'ribbit-auto-draft';
export const DRAFT_STORE_NAME = 'drafts';
export const DRAFT_KEY_PREFIX = 'draft:v1';

export type DraftUserAppScope = {
  appId: string;
  guestSpaceId: string;
  userCode: string;
};

export type DraftKeyScope = DraftUserAppScope & {
  mode: DraftMode;
  targetKey: string;
};

export type SaveDraftResult =
  | { status: 'saved'; evictedCount: number }
  | { status: 'quota-exceeded' }
  | { status: 'disabled' }
  | { status: 'error'; error: unknown };

export interface DraftStore {
  isPersistenceAvailable(): boolean;
  disablePersistence(): void;
  buildScopePrefix(scope: DraftUserAppScope): string;
  buildKey(scope: DraftKeyScope): string;
  load(params: { key: string; ttlMs: number; now?: number }): Promise<DraftEnvelope | null>;
  save(params: {
    envelope: DraftEnvelope;
    maxDraftsPerApp: number;
    ttlMs: number;
    now?: number;
  }): Promise<SaveDraftResult>;
  remove(key: string): Promise<void>;
  listForUserApp(
    params: DraftUserAppScope & { ttlMs: number; now?: number }
  ): Promise<DraftEnvelope[]>;
  clearForUserApp(scope: DraftUserAppScope): Promise<number>;
  scheduleCleanup(params: DraftUserAppScope & { ttlMs: number }): void;
}

const encodeKeyPart = (part: string): string => encodeURIComponent(part);

export const buildDraftScopePrefix = (scope: DraftUserAppScope): string =>
  joinCacheKey(
    DRAFT_KEY_PREFIX,
    encodeKeyPart(scope.guestSpaceId),
    encodeKeyPart(scope.appId),
    encodeKeyPart(scope.userCode)
  );

export const buildDraftKey = (scope: DraftKeyScope): string =>
  joinCacheKey(buildDraftScopePrefix(scope), scope.mode, encodeKeyPart(scope.targetKey));

export const createDraftStore = (params?: {
  idbStore?: IdbStore;
  persistenceGuard?: PersistenceGuard;
  /** テスト用: IndexedDB 非搭載環境でもインメモリ IdbStore を使えるようにするための上書き */
  isStorageSupported?: () => boolean;
}): DraftStore => {
  const idbStore =
    params?.idbStore ??
    createIdbStore({
      dbName: DRAFT_DB_NAME,
      storeName: DRAFT_STORE_NAME,
    });
  const guard = params?.persistenceGuard ?? createPersistenceGuard();
  const isStorageSupported =
    params?.isStorageSupported ??
    (() => (params?.idbStore ? true : typeof indexedDB !== 'undefined'));

  const isExpiredEnvelope = (envelope: DraftEnvelope, ttlMs: number, now: number): boolean =>
    now - envelope.savedAt > ttlMs;

  const parseOrDelete = async (
    key: string,
    ttlMs: number,
    now: number
  ): Promise<DraftEnvelope | null> => {
    const raw = await idbStore.get(key);
    if (raw === undefined) {
      return null;
    }

    const parsed = DraftEnvelopeV1Schema.safeParse(raw);
    if (!parsed.success || isExpiredEnvelope(parsed.data, ttlMs, now)) {
      await idbStore.delete(key).catch(() => undefined);
      return null;
    }

    return parsed.data;
  };

  // 読み込み・一覧・削除は容量超過（guard.disable）後でも継続可能にし、
  // ユーザーによる容量解放やレコード保存成功時の下書き削除が阻害されないようにする。
  const load: DraftStore['load'] = async ({ key, ttlMs, now = Date.now() }) => {
    if (!isStorageSupported()) {
      return null;
    }

    try {
      return await parseOrDelete(key, ttlMs, now);
    } catch {
      return null;
    }
  };

  const listForUserApp: DraftStore['listForUserApp'] = async ({
    appId,
    guestSpaceId,
    userCode,
    ttlMs,
    now = Date.now(),
  }) => {
    if (!isStorageSupported()) {
      return [];
    }

    const prefix = `${buildDraftScopePrefix({ appId, guestSpaceId, userCode })}:`;

    try {
      const keys = await idbStore.getAllKeys();
      const ownKeys = keys.filter((key) => key.startsWith(prefix));
      const loaded = await Promise.all(ownKeys.map((key) => parseOrDelete(key, ttlMs, now)));
      return loaded
        .filter((item): item is DraftEnvelope => item !== null)
        .sort((a, b) => b.savedAt - a.savedAt);
    } catch {
      return [];
    }
  };

  const evictOverflow = async (params: {
    scope: DraftUserAppScope;
    keepKey: string;
    maxDraftsPerApp: number;
    ttlMs: number;
    now: number;
  }): Promise<number> => {
    const { scope, keepKey, maxDraftsPerApp, ttlMs, now } = params;
    const entries = await listForUserApp({ ...scope, ttlMs, now });
    if (entries.length <= maxDraftsPerApp) {
      return 0;
    }

    const candidates = entries
      .filter((entry) => entry.key !== keepKey)
      .sort((a, b) => a.savedAt - b.savedAt);

    const overflowCount = entries.length - maxDraftsPerApp;
    const toDelete = candidates.slice(0, overflowCount);

    await Promise.all(toDelete.map((entry) => idbStore.delete(entry.key).catch(() => undefined)));
    return toDelete.length;
  };

  const save: DraftStore['save'] = async ({
    envelope,
    maxDraftsPerApp,
    ttlMs,
    now = Date.now(),
  }) => {
    if (!isStorageSupported() || !guard.isAvailable()) {
      return { status: 'disabled' };
    }

    try {
      await idbStore.put(envelope.key, envelope);
    } catch (error) {
      if (isQuotaExceededError(error)) {
        guard.disable();
        return { status: 'quota-exceeded' };
      }
      return { status: 'error', error };
    }

    const evictedCount = await evictOverflow({
      scope: {
        appId: envelope.appId,
        guestSpaceId: envelope.guestSpaceId,
        userCode: envelope.userCode,
      },
      keepKey: envelope.key,
      maxDraftsPerApp,
      ttlMs,
      now,
    }).catch(() => 0);

    return { status: 'saved', evictedCount };
  };

  const remove: DraftStore['remove'] = async (key) => {
    if (!isStorageSupported()) {
      return;
    }

    try {
      await idbStore.delete(key);
    } catch {
      // 削除失敗はベストエフォートで握りつぶす
    }
  };

  const clearForUserApp: DraftStore['clearForUserApp'] = async (scope) => {
    if (!isStorageSupported()) {
      return 0;
    }

    const prefix = `${buildDraftScopePrefix(scope)}:`;

    try {
      const keys = await idbStore.getAllKeys();
      const ownKeys = keys.filter((key) => key.startsWith(prefix));
      await Promise.all(ownKeys.map((key) => idbStore.delete(key).catch(() => undefined)));
      return ownKeys.length;
    } catch {
      return 0;
    }
  };

  // 他アプリ・他ユーザーの保持期間設定を侵害しないよう、
  // 必ず同一 (guestSpaceId, appId, userCode) スコープ配下のみを掃除対象とする。
  const scheduleCleanup: DraftStore['scheduleCleanup'] = ({
    appId,
    guestSpaceId,
    userCode,
    ttlMs,
  }) => {
    if (!isStorageSupported()) {
      return;
    }

    const scopePrefix = `${buildDraftScopePrefix({ appId, guestSpaceId, userCode })}:`;

    idbStore.scheduleIdleCleanup({
      keyPrefix: scopePrefix,
      isExpired: (raw) => {
        const parsed = DraftEnvelopeV1Schema.safeParse(raw);
        return !parsed.success || isExpiredEnvelope(parsed.data, ttlMs, Date.now());
      },
    });
  };

  return {
    isPersistenceAvailable: guard.isAvailable,
    disablePersistence: guard.disable,
    buildScopePrefix: buildDraftScopePrefix,
    buildKey: buildDraftKey,
    load,
    save,
    remove,
    listForUserApp,
    clearForUserApp,
    scheduleCleanup,
  };
};

export const defaultDraftStore = createDraftStore();
