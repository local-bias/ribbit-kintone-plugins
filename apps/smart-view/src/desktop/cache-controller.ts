import { getApp, type kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  CACHE_ENVELOPE_VERSION,
  type CacheEnvelope,
  createAppSchemaCache,
  createIdbStore,
  createPersistenceGuard,
  createRecordCache,
  DEFAULT_BASELINE_MAX_AGE_MS,
  fetchSyncWatermark,
  findUpdatedTimeFieldCode,
  getMaxUpdatedTime,
  hashString,
  isBaselineExpired,
  type RevalidateCacheResult,
  revalidateCache,
  shouldPersistUnchangedEnvelope,
} from '@repo/idb-cache';
import { z } from 'zod';
import { isProd, PLUGIN_ID } from '@/lib/global';
import type { AppFormLayout } from '@/lib/kintone';
import { store } from '@/lib/store';
import { allTableRowsAtom } from './states/records';
import type { TableRow } from './static';

export type { CacheEnvelope, RevalidateCacheResult };

/** 直前のサーバー同期時点の状態。書き戻しでは行から計算し直さずにこれを引き継ぐ */
export type RecordCacheSyncState = Pick<
  CacheEnvelope,
  'maxUpdatedTime' | 'syncStartedAt' | 'baselineFetchedAt' | 'syncWatermark'
>;
export {
  CACHE_ENVELOPE_VERSION,
  fetchSyncWatermark,
  findUpdatedTimeFieldCode,
  getMaxUpdatedTime,
  isBaselineExpired,
  revalidateCache,
  shouldPersistUnchangedEnvelope,
};

// lookup-plusとはDB/objectStoreを分離し、片方のquota超過がもう片方に波及しないようにする
const idbStore = createIdbStore({
  dbName: 'ribbit-smart-view-plus-cache',
  storeName: 'record-cache',
});

// レコードキャッシュとアプリスキーマキャッシュで1つのquota超過状態を共有する
// (どちらかでQuotaExceededErrorが起きたら両方の永続化を停止する)
const persistenceGuard = createPersistenceGuard();

// 差分同期で整合性を保ち、全件取得からの経過期間(isBaselineExpired)で定期的に全件取得し直すため、
// TTLは全件取得の最大保持期間に揃える。24時間のままだと、変更の無いアプリを毎日開くだけで
// 全件取得に戻ってしまう(変更が無い表示ではエンベロープを保存し直さないため)
const RECORD_CACHE_TTL_MS = DEFAULT_BASELINE_MAX_AGE_MS;

const recordCache = createRecordCache({
  idbStore,
  keyPrefix: `konomi-smart-view-plus:${PLUGIN_ID}`,
  ttlMs: RECORD_CACHE_TTL_MS,
  persistenceGuard,
});

export const isRecordCachePersistenceAvailable = (): boolean =>
  recordCache.isPersistenceAvailable();

const appSchemaCache = createAppSchemaCache({
  idbStore,
  keyPrefix: `konomi-smart-view-plus-schema:${PLUGIN_ID}`,
  persistenceGuard,
});

export const isAppSchemaCachePersistenceAvailable = (): boolean =>
  appSchemaCache.isPersistenceAvailable();

/** 自プラグイン分の期限切れ・破損したアプリスキーマキャッシュをアイドル時にまとめて削除する */
export const scheduleExpiredAppSchemaCacheCleanup = (): void => appSchemaCache.scheduleCleanup();

const inFlightAppModifiedAt = new Map<string, Promise<string | null>>();

/**
 * getFormFields/getFormLayoutのキャッシュ有効性判定に使うアプリのmodifiedAtを解決する。
 *
 * 1ページロードの中でensureFieldProperties(自アプリ・結合アプリ)とinitializeAppFormLayoutが
 * 並行して同じアプリのmodifiedAtを必要とすることがあるため、in-flight中は同一Promiseを共有し、
 * getAppの呼び出しを1アプリにつき1回に抑える。解決後はエントリを破棄するため、
 * 次回のページ表示では改めて最新のmodifiedAtを取得する(常に鮮度を検証する)。
 * 失敗時はnullを返し、呼び出し側はキャッシュを使わず通常のfetchにフォールバックする。
 */
export const getAppModifiedAt = (params: {
  appId: string;
  guestSpaceId: string | undefined;
}): Promise<string | null> => {
  const key = `${params.appId}:${params.guestSpaceId ?? ''}`;
  const existing = inFlightAppModifiedAt.get(key);
  if (existing) {
    return existing;
  }

  const promise = getApp({ id: params.appId, guestSpaceId: params.guestSpaceId, debug: !isProd })
    .then((app) => app.modifiedAt)
    .catch(() => null)
    .finally(() => {
      inFlightAppModifiedAt.delete(key);
    });

  inFlightAppModifiedAt.set(key, promise);
  return promise;
};

// getFormFields/getFormLayoutのレスポンスは構造化クローンでそのまま往復するため、
// 深いスキーマ検証は不要(kintoneAPI側の型は@repo/idb-cacheには依存させたくないため緩いzod型で扱う)
const FormFieldsPayloadSchema = z.record(
  z.string(),
  z.unknown()
) as unknown as z.ZodType<kintoneAPI.FieldProperties>;
const FormLayoutPayloadSchema = z.array(z.unknown()) as unknown as z.ZodType<AppFormLayout>;

export const loadCachedFormFields = (params: {
  appId: string;
  guestSpaceId: string | undefined;
  appModifiedAt: string;
}): Promise<kintoneAPI.FieldProperties | null> =>
  appSchemaCache.load({
    appId: params.appId,
    guestSpaceId: params.guestSpaceId,
    kind: 'form-fields',
    schema: FormFieldsPayloadSchema,
    currentAppModifiedAt: params.appModifiedAt,
  });

export const saveCachedFormFields = (params: {
  appId: string;
  guestSpaceId: string | undefined;
  appModifiedAt: string;
  properties: kintoneAPI.FieldProperties;
}): Promise<void> =>
  appSchemaCache.save({
    appId: params.appId,
    guestSpaceId: params.guestSpaceId,
    kind: 'form-fields',
    appModifiedAt: params.appModifiedAt,
    payload: params.properties,
  });

export const loadCachedFormLayout = (params: {
  appId: string;
  guestSpaceId: string | undefined;
  appModifiedAt: string;
}): Promise<AppFormLayout | null> =>
  appSchemaCache.load({
    appId: params.appId,
    guestSpaceId: params.guestSpaceId,
    kind: 'form-layout',
    schema: FormLayoutPayloadSchema,
    currentAppModifiedAt: params.appModifiedAt,
  });

export const saveCachedFormLayout = (params: {
  appId: string;
  guestSpaceId: string | undefined;
  appModifiedAt: string;
  layout: AppFormLayout;
}): Promise<void> =>
  appSchemaCache.save({
    appId: params.appId,
    guestSpaceId: params.guestSpaceId,
    kind: 'form-layout',
    appModifiedAt: params.appModifiedAt,
    payload: params.layout,
  });

const ALL_FIELDS_SENTINEL = '__ALL__';

const buildCacheKey = (params: { appId: string; conditionId: string }): string => {
  const loginUserCode = kintone.getLoginUser()?.code ?? 'unknown';
  return recordCache.buildCacheKey(loginUserCode, params.appId, params.conditionId);
};

/**
 * アプリ・クエリ条件・取得フィールド・アプリの更新日時の組み合わせをフィンガープリント化する。
 *
 * アプリの更新日時を含めることで、フィールドの追加やアクセス権などアプリ設定の変更時に
 * キャッシュを失効させる(これらの変更はレコードの更新日時に現れず、差分同期では検知できない)。
 *
 * フィールドと無関係な設定変更でも全ユーザーが一度ずつ全件取得することになるが、
 * 閲覧権限を外したフィールドの値がキャッシュから表示され続けることを防ぐのを優先している。
 * アプリ設定の変更は頻繁ではないため、API呼び出し数への影響は限定的と判断した
 */
export const buildSmartViewConfigHash = (params: {
  appId: string;
  guestSpaceId: string | undefined;
  queryCondition: string;
  fields: string[] | undefined;
  appModifiedAt: string | null;
}): string => {
  const normalized = {
    appId: params.appId,
    guestSpaceId: params.guestSpaceId ?? '',
    queryCondition: params.queryCondition,
    fields: params.fields ? params.fields.toSorted() : ALL_FIELDS_SENTINEL,
    appModifiedAt: params.appModifiedAt ?? '',
  };
  return hashString(JSON.stringify(normalized));
};

export const loadRecordCacheEnvelope = (params: {
  appId: string;
  conditionId: string;
  expectedConfigHash: string;
}): Promise<CacheEnvelope | null> =>
  recordCache.loadCacheEnvelope({
    key: buildCacheKey(params),
    expectedConfigHash: params.expectedConfigHash,
  });

export const saveRecordCacheEnvelope = (params: {
  appId: string;
  conditionId: string;
  envelope: CacheEnvelope;
}): Promise<void> =>
  recordCache.saveCacheEnvelope({ key: buildCacheKey(params), envelope: params.envelope });

/** 一括更新など、行単位の差分をatomへ反映できない更新の直後に呼び出し、次回表示時は全件再取得させる */
export const invalidateRecordCache = (params: {
  appId: string;
  conditionId: string;
}): Promise<void> => idbStore.delete(buildCacheKey(params));

/** 自プラグイン分の期限切れ・破損キャッシュをアイドル時にまとめて削除する */
export const scheduleExpiredRecordCacheCleanup = (): void =>
  recordCache.scheduleExpiredCacheCleanup();

// 自アプリのレコードキャッシュとはキープレフィックスを分離し、それぞれ独立してTTL失効・
// クリーンアップできるようにする(同一idbStore上で共存し、quota無効化状態のみ共有する)
const joinedRecordCache = createRecordCache({
  idbStore,
  keyPrefix: `konomi-smart-view-plus-joined:${PLUGIN_ID}`,
  ttlMs: RECORD_CACHE_TTL_MS,
  persistenceGuard,
});

const buildJoinedCacheKey = (params: { dstAppId: string; joinConditionId: string }): string => {
  const loginUserCode = kintone.getLoginUser()?.code ?? 'unknown';
  return joinedRecordCache.buildCacheKey(loginUserCode, params.dstAppId, params.joinConditionId);
};

/**
 * 結合先アプリ・キーフィールド・取得フィールド・結合キー値の集合をフィンガープリント化する。
 *
 * 結合クエリ(`dstKeyFieldCode in (...)`)は自アプリの行から動的に導出したキー値集合に
 * 依存するため、キー値集合が変化した場合は別のキャッシュとして扱い、必ず全件取得へ
 * フォールバックさせる(誤って古いメンバーシップのキャッシュを使い回さないようにする)。
 * 結合先アプリの更新日時も含め、アプリ設定の変更時にキャッシュを失効させる
 */
export const buildJoinConfigHash = (params: {
  dstAppId: string;
  dstGuestSpaceId: string | undefined;
  dstKeyFieldCode: string;
  fields: string[];
  keyValues: string[];
  dstAppModifiedAt: string | null;
}): string => {
  const normalized = {
    dstAppId: params.dstAppId,
    dstGuestSpaceId: params.dstGuestSpaceId ?? '',
    dstKeyFieldCode: params.dstKeyFieldCode,
    fields: params.fields.toSorted(),
    keyValues: [...new Set(params.keyValues)].sort(),
    dstAppModifiedAt: params.dstAppModifiedAt ?? '',
  };
  return hashString(JSON.stringify(normalized));
};

export const loadJoinedRecordCacheEnvelope = (params: {
  dstAppId: string;
  joinConditionId: string;
  expectedConfigHash: string;
}): Promise<CacheEnvelope | null> =>
  joinedRecordCache.loadCacheEnvelope({
    key: buildJoinedCacheKey(params),
    expectedConfigHash: params.expectedConfigHash,
  });

export const saveJoinedRecordCacheEnvelope = (params: {
  dstAppId: string;
  joinConditionId: string;
  envelope: CacheEnvelope;
}): Promise<void> =>
  joinedRecordCache.saveCacheEnvelope({
    key: buildJoinedCacheKey(params),
    envelope: params.envelope,
  });

/** 自プラグイン分の期限切れ・破損した結合レコードキャッシュをアイドル時にまとめて削除する */
export const scheduleExpiredJoinedRecordCacheCleanup = (): void =>
  joinedRecordCache.scheduleExpiredCacheCleanup();

const WRITE_THROUGH_DEBOUNCE_MS = 1500;

let stopWriteThrough: (() => void) | null = null;

/**
 * 稼働中のwrite-through購読を停止する。
 *
 * キャッシュが無効なビューへ遷移した場合や、キャッシュ有効パスの途中で例外が
 * 発生した場合はbeginRecordCacheWriteThroughが呼ばれないため、前のビューの
 * 購読が生き残ったままだと、そのビューとは無関係なallTableRowsAtomの変更が
 * 誤って前のビューのキャッシュキーへ書き戻されてしまう(キャッシュ破損)。
 * これを防ぐため、initializeRecordsの冒頭で必ず呼び出す。
 */
export const stopRecordCacheWriteThrough = (): void => {
  stopWriteThrough?.();
  stopWriteThrough = null;
};

/**
 * allTableRowsAtomの変更(インライン編集・削除・新規作成)をキャッシュへ書き戻す。
 * これらの操作は行単位でatomを直接更新するため、atomの変化を監視するだけで
 * 更新系4経路のうち3経路(一括更新を除く)のキャッシュ整合を自動的に保てる。
 *
 * 一覧の再表示ごとに呼び出され、前回分の購読は自動的に停止する。
 *
 * 最大更新日時・基準時刻などの同期状態は行から計算し直さず、直前のサーバー同期時点の値を引き継ぐ。
 * 行には自分の編集結果しか反映されていないため、行から計算すると自分の編集より前に
 * 他ユーザーが行った更新の時刻を飛び越えてしまい、次回の差分取得で取りこぼすため。
 */
export const beginRecordCacheWriteThrough = (params: {
  appId: string;
  conditionId: string;
  configHash: string;
  updatedFieldCode: string;
  /** 直前のサーバー同期時点の状態 */
  syncState: RecordCacheSyncState;
  /** テストでデバウンス待ちを短縮するためのオーバーライド */
  debounceMs?: number;
}): void => {
  stopRecordCacheWriteThrough();

  let timer: ReturnType<typeof setTimeout> | null = null;

  // 呼び出し側はエンベロープ全体を渡すことがあるため、展開せずに同期状態だけを取り出す
  // (展開すると前回のsavedAt・configHash等で上書きしてしまう)
  const { maxUpdatedTime, syncStartedAt, baselineFetchedAt, syncWatermark } = params.syncState;

  const persist = (rows: TableRow[]) => {
    const records = rows.map((row) => row.record);
    void saveRecordCacheEnvelope({
      appId: params.appId,
      conditionId: params.conditionId,
      envelope: {
        version: CACHE_ENVELOPE_VERSION,
        savedAt: Date.now(),
        configHash: params.configHash,
        maxUpdatedTime,
        updatedFieldCode: params.updatedFieldCode,
        syncStartedAt,
        baselineFetchedAt,
        syncWatermark,
        count: records.length,
        records,
      },
    });
  };

  const unsubscribe = store.sub(allTableRowsAtom, () => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(
      () => persist(store.get(allTableRowsAtom)),
      params.debounceMs ?? WRITE_THROUGH_DEBOUNCE_MS
    );
  });

  stopWriteThrough = () => {
    if (timer) {
      clearTimeout(timer);
    }
    unsubscribe();
  };
};
