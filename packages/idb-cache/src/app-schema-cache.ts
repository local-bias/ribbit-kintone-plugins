import { type ZodType, z } from 'zod';
import type { IdbStore } from './idb';
import {
  createPersistenceGuard,
  isQuotaExceededError,
  type PersistenceGuard,
} from './record-cache';

const CACHE_ENVELOPE_VERSION = 1;
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const AppSchemaEnvelopeSchema = z.object({
  version: z.literal(CACHE_ENVELOPE_VERSION),
  savedAt: z.number(),
  appModifiedAt: z.string(),
  kind: z.string(),
  payload: z.unknown(),
});

type AppSchemaEnvelope = z.infer<typeof AppSchemaEnvelopeSchema>;

export interface AppSchemaCache {
  isPersistenceAvailable(): boolean;
  disablePersistence(): void;
  /**
   * アプリのmodifiedAt(呼び出し側がgetAppで解決して渡す)をフィンガープリントとして使い、
   * 前回キャッシュ時から変化していなければpayloadをそのまま返す。
   * 破損・期限切れ・フィンガープリント不一致・payloadスキーマ不一致のいずれの場合もnullを返し、例外は投げない
   */
  load<T>(params: {
    appId: string;
    guestSpaceId: string | undefined;
    kind: string;
    schema: ZodType<T>;
    currentAppModifiedAt: string;
  }): Promise<T | null>;
  /** 失敗しても例外を投げない(キャッシュ永続化はベストエフォート) */
  save(params: {
    appId: string;
    guestSpaceId: string | undefined;
    kind: string;
    appModifiedAt: string;
    payload: unknown;
  }): Promise<void>;
  /** 自キャッシュ分の期限切れ・破損エントリをアイドル時にまとめて削除する */
  scheduleCleanup(): void;
}

export const createAppSchemaCache = (params: {
  idbStore: IdbStore;
  keyPrefix: string;
  ttlMs?: number;
  persistenceGuard?: PersistenceGuard;
}): AppSchemaCache => {
  const { idbStore, keyPrefix, ttlMs = DEFAULT_CACHE_TTL_MS } = params;
  const guard = params.persistenceGuard ?? createPersistenceGuard();

  // アプリ・ゲストスペース・種別(form-fields / form-layout等)のみでキーを構成する。
  // フォームのスキーマはどのログインユーザー・プラグイン条件から見ても同一のため、
  // レコードキャッシュとは異なりユーザー/条件でスコープを絞らずキャッシュを共有できる
  const buildCacheKey = (params: {
    appId: string;
    guestSpaceId: string | undefined;
    kind: string;
  }): string => `${keyPrefix}:${params.appId}:${params.guestSpaceId ?? ''}:${params.kind}`;

  const load: AppSchemaCache['load'] = async ({
    appId,
    guestSpaceId,
    kind,
    schema,
    currentAppModifiedAt,
  }) => {
    if (!guard.isAvailable()) {
      return null;
    }

    const key = buildCacheKey({ appId, guestSpaceId, kind });

    try {
      const raw = await idbStore.get(key);
      if (raw === undefined) {
        return null;
      }

      const parsedEnvelope = AppSchemaEnvelopeSchema.safeParse(raw);
      if (!parsedEnvelope.success) {
        await idbStore.delete(key).catch(() => undefined);
        return null;
      }

      const isExpired = Date.now() - parsedEnvelope.data.savedAt > ttlMs;
      const isStale = parsedEnvelope.data.appModifiedAt !== currentAppModifiedAt;
      if (isExpired || isStale) {
        await idbStore.delete(key).catch(() => undefined);
        return null;
      }

      const parsedPayload = schema.safeParse(parsedEnvelope.data.payload);
      if (!parsedPayload.success) {
        await idbStore.delete(key).catch(() => undefined);
        return null;
      }

      return parsedPayload.data;
    } catch {
      return null;
    }
  };

  const save: AppSchemaCache['save'] = async ({
    appId,
    guestSpaceId,
    kind,
    appModifiedAt,
    payload,
  }) => {
    if (!guard.isAvailable()) {
      return;
    }

    const key = buildCacheKey({ appId, guestSpaceId, kind });
    const envelope: AppSchemaEnvelope = {
      version: CACHE_ENVELOPE_VERSION,
      savedAt: Date.now(),
      appModifiedAt,
      kind,
      payload,
    };

    try {
      await idbStore.put(key, envelope);
    } catch (error) {
      await idbStore.delete(key).catch(() => undefined);
      if (isQuotaExceededError(error)) {
        guard.disable();
      }
    }
  };

  const scheduleCleanup: AppSchemaCache['scheduleCleanup'] = () => {
    if (!guard.isAvailable()) {
      return;
    }

    idbStore.scheduleIdleCleanup({
      keyPrefix: `${keyPrefix}:`,
      isExpired: (raw) => {
        const parsed = AppSchemaEnvelopeSchema.safeParse(raw);
        return !parsed.success || Date.now() - parsed.data.savedAt > ttlMs;
      },
    });
  };

  return {
    isPersistenceAvailable: guard.isAvailable,
    disablePersistence: guard.disable,
    load,
    save,
    scheduleCleanup,
  };
};
