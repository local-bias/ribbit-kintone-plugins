import { getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { isDev } from '@/lib/global';
import { withoutIgnoredFields } from '@/lib/kintone';
import { store } from '@/lib/store';
import {
  getAppModifiedAt,
  isAppSchemaCachePersistenceAvailable,
  loadCachedFormFields,
  saveCachedFormFields,
} from './cache-controller';
import { currentAppIdAtom, fieldPropertiesAtom, propertiesReadyAtom } from './states/kintone';

const fetchFieldProperties = async (params: {
  appId: string;
  guestSpaceId: string | undefined;
  isCacheEnabled: boolean;
}): Promise<kintoneAPI.FieldProperties> => {
  const { appId, guestSpaceId, isCacheEnabled } = params;
  const cachePersistable = isCacheEnabled && isAppSchemaCachePersistenceAvailable();

  if (cachePersistable) {
    const appModifiedAt = await getAppModifiedAt({ appId, guestSpaceId });
    if (appModifiedAt !== null) {
      const cached = await loadCachedFormFields({ appId, guestSpaceId, appModifiedAt });
      if (cached) {
        return withoutIgnoredFields(cached);
      }

      const { properties } = await getFormFields({ app: appId, guestSpaceId, debug: isDev });
      await saveCachedFormFields({ appId, guestSpaceId, appModifiedAt, properties });
      return withoutIgnoredFields(properties);
    }
  }

  const { properties } = await getFormFields({ app: appId, guestSpaceId, debug: isDev });
  return withoutIgnoredFields(properties);
};

// initializeRecords・initializeAppProperties・結合アプリ初期化フックが未awaitで
// 同時に起動されるため、同一appIdへの並行呼び出しをネットワーク1回に集約する
const inFlightRequests = new Map<string, Promise<kintoneAPI.FieldProperties>>();

/**
 * 指定アプリのフィールド定義(GROUP・REFERENCE_TABLEを除く)を解決し、fieldPropertiesAtomへ格納する。
 *
 * fieldPropertiesAtomに既に値があれば即座にそれを返す。無い場合、isCacheEnabledがtrueかつ
 * IndexedDB永続化が利用可能であれば、アプリのmodifiedAtをフィンガープリントにキャッシュを利用し、
 * 変化が無ければgetFormFieldsの呼び出し自体を省略する。
 */
export const ensureFieldProperties = async (params: {
  appId: string;
  guestSpaceId: string | undefined;
  isCacheEnabled: boolean;
}): Promise<kintoneAPI.FieldProperties> => {
  const { appId, guestSpaceId, isCacheEnabled } = params;

  const existing = store.get(fieldPropertiesAtom(appId));
  if (Object.keys(existing).length) {
    return existing;
  }

  const inFlight = inFlightRequests.get(appId);
  if (inFlight) {
    return inFlight;
  }

  const request = fetchFieldProperties({ appId, guestSpaceId, isCacheEnabled }).finally(() => {
    inFlightRequests.delete(appId);
  });
  inFlightRequests.set(appId, request);

  const properties = await request;
  store.set(fieldPropertiesAtom(appId), properties);
  // このアプリが現在表示中のアプリ自身のフィールド定義であれば、
  // propertiesReadyAtomを立てて他の初期化フロー(結合アプリのプロパティ取得等)の待機を解除する
  if (appId === store.get(currentAppIdAtom)) {
    store.set(propertiesReadyAtom, true);
  }
  return properties;
};
