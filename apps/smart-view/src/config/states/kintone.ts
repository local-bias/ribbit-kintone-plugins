import { getAppId, getFormFields, getViews, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { atomWithDefault, unwrap } from '@repo/jotai/utils';
import { eagerAtom } from 'jotai-eager';
import { atomFamily } from 'jotai-family';
import { GUEST_SPACE_ID, isDev, isProd } from '@/lib/global';
import { t } from '@/lib/i18n';
import { joinConditionsAtom } from './plugin';

export const currentAppIdAtom = atom(() => {
  const appId = getAppId();
  if (!appId) {
    throw new Error(t('config.error.appInfoRetrievalFailedError'));
  }
  return appId;
});

/**
 * ユーザーがアクセス可能なすべてのkintoneアプリ
 *
 * コンポーネント外から非同期的に初期化される
 */
export const allKintoneAppsAtom = atom<kintoneAPI.App[]>([]);

/**
 * 結合先アプリとして選択可能なアプリのリスト
 */
export const joinableKintoneAppsAtom = eagerAtom((get) => {
  const currentAppId = get(currentAppIdAtom);
  const currentApp = String(currentAppId);

  const joinConditions = get(joinConditionsAtom);
  const selectedApps = joinConditions.map((condition) => condition.dstAppId);

  // 現在のアプリと、既に選択されているアプリを除外
  const apps = get(allKintoneAppsAtom);
  return apps.filter((app) => {
    return app.appId !== currentApp && !selectedApps.includes(app.appId);
  });
});

export const kintoneSpacesAtom = atom<kintoneAPI.rest.space.GetSpaceResponse[]>([]);

export const allAppViewsAtom = atomWithDefault<
  Record<string, kintoneAPI.view.Response> | Promise<Record<string, kintoneAPI.view.Response>>
>(async (get) => {
  const app = get(currentAppIdAtom);
  const { views } = await getViews({
    app,
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
  });

  return views;
});

/**
 * 一覧の取得に失敗した場合のエラーメッセージ。取得中は `null`
 *
 * 内側の atom は失敗を捕捉してメッセージに変換するため、reject しない
 */
export const allAppViewsErrorMessageAtom = unwrap(
  atom<Promise<string | null>>(async (get) => {
    try {
      await get(allAppViewsAtom);
      return null;
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        return error.message;
      }
      if (
        error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
      ) {
        return error.message;
      }
      if (typeof error === 'string') {
        return error;
      }
      return t('config.error.appViewsRetrievalFailedError');
    }
  }),
  () => null
);

export const safeAllAppViewsAtom = atom(async (get) => {
  try {
    return await get(allAppViewsAtom);
  } catch {
    return {};
  }
});

export const customViewsAtom = atom(async (get) => {
  const allViews = await get(safeAllAppViewsAtom);

  const filtered = Object.entries(allViews).filter(([, view]) => view.type === 'CUSTOM');

  return filtered.reduce<Record<string, kintoneAPI.view.Response>>(
    (acc, [name, view]) => ({ ...acc, [name]: view }),
    {}
  );
});

export const listViewsAtom = atom(async (get) => {
  const allViews = await get(safeAllAppViewsAtom);

  const filtered = Object.entries(allViews).filter(([, view]) => view.type === 'LIST');

  return filtered.reduce<Record<string, kintoneAPI.view.Response>>(
    (acc, [name, view]) => ({ ...acc, [name]: view }),
    {}
  );
});

export const dstAppFieldsAtom = atomFamily((appId: string) =>
  atom<Promise<kintoneAPI.FieldProperty[]>>(async () => {
    if (!appId) {
      return [];
    }
    const { properties } = await getFormFields({
      app: appId,
      guestSpaceId: GUEST_SPACE_ID,
      debug: !isProd,
    });

    const fields = Object.values(properties);

    const notAllowedTypes: kintoneAPI.FieldPropertyType[] = ['REFERENCE_TABLE', 'GROUP'];

    const filteredFields = fields.filter((field) => !notAllowedTypes.includes(field.type));

    return filteredFields.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
  })
);
