import {
  getAllApps,
  getAppId,
  getFormFields,
  getFormLayout,
  getSpace,
  getViews,
  type kintoneAPI,
  withSpaceIdFallback,
} from '@konomi-app/kintone-utilities';
import { sortByIndex } from '@repo/utils';
import { type Atom, atom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { isDeepEqual } from 'remeda';
import invariant from 'tiny-invariant';

export const currentAppIdAtom = atom(() => {
  const app = getAppId();
  invariant(app, 'App ID not found');
  return app;
});

export const appFormFieldsAtom = atomFamily(
  (params: Parameters<typeof getFormFields>[0]) =>
    atom<Promise<kintoneAPI.FieldProperty[]>>(async () => {
      const { properties } = await getFormFields(params);
      const values = Object.values(properties);
      return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
    }),
  (a, b) =>
    isDeepEqual(
      { ...a, preview: !!a.preview, debug: !!a.debug },
      { ...b, preview: !!b.preview, debug: !!b.debug }
    )
);

/**
 * 現在のアプリのフォームフィールド一覧を取得する atom を生成します。
 * 既定では設定画面向けに `preview: true` で取得します。
 */
export const createCurrentAppFieldsAtom = (params?: {
  guestSpaceId?: string;
  preview?: boolean;
  debug?: boolean;
}) => {
  const { guestSpaceId, preview = true, debug } = params ?? {};
  return atom((get) => {
    const app = get(currentAppIdAtom);
    return get(
      appFormFieldsAtom({
        app,
        guestSpaceId,
        preview,
        ...(debug !== undefined ? { debug } : {}),
      })
    );
  });
};

export const appFormLayoutState = atomFamily(
  (params: Parameters<typeof getFormLayout>[0]) =>
    atom<Promise<kintoneAPI.Layout>>(async () => {
      const { layout } = await getFormLayout(params);
      return layout;
    }),
  (a, b) =>
    isDeepEqual(
      { ...a, preview: !!a.preview, debug: !!a.debug },
      { ...b, preview: !!b.preview, debug: !!b.debug }
    )
);

export const appViewsAtom = atomFamily(
  (params: Parameters<typeof getViews>[0]) =>
    atom<Promise<kintoneAPI.view.Response[]>>(async () => {
      const { views } = await getViews(params);
      return Object.values(views);
    }),
  (a, b) =>
    isDeepEqual(
      { ...a, preview: !!a.preview, debug: !!a.debug },
      { ...b, preview: !!b.preview, debug: !!b.debug }
    )
);

export const allKintoneAppsAtom = atom<Promise<kintoneAPI.App[]>>(async () => {
  return getAllApps();
});

/**
 * ゲストスペース ID や任意の再取得トリガー atom を指定できるアプリ一覧 atom を生成します。
 */
export const createAllKintoneAppsAtom = (options?: {
  guestSpaceId?: string;
  debug?: boolean;
  refreshAtom?: Atom<unknown>;
  sortByAppId?: boolean;
}): Atom<Promise<kintoneAPI.App[]>> => {
  const { guestSpaceId, debug, refreshAtom, sortByAppId = false } = options ?? {};
  return atom<Promise<kintoneAPI.App[]>>(async (get) => {
    if (refreshAtom) {
      get(refreshAtom);
    }
    const params: Parameters<typeof getAllApps>[0] = {
      ...(guestSpaceId !== undefined ? { guestSpaceId } : {}),
      ...(debug !== undefined ? { debug } : {}),
    };
    const apps = await getAllApps(Object.keys(params).length > 0 ? params : undefined);
    return sortByAppId ? [...apps].sort((a, b) => Number(a.appId) - Number(b.appId)) : apps;
  });
};

/**
 * 現在のアプリの一覧設定（views）を取得する atom を生成します。
 * `sorted: true` を指定すると `index` 昇順でソートして返却します。
 */
export const createCurrentAppViewsAtom = (options?: {
  guestSpaceId?: string;
  preview?: boolean;
  debug?: boolean;
  sorted?: boolean;
}): Atom<Promise<kintoneAPI.view.Response[]>> => {
  const { guestSpaceId, preview = true, debug, sorted = false } = options ?? {};
  return atom<Promise<kintoneAPI.view.Response[]>>(async (get) => {
    const app = get(currentAppIdAtom);
    const { views } = await getViews({
      app,
      preview,
      ...(guestSpaceId !== undefined ? { guestSpaceId } : {}),
      ...(debug !== undefined ? { debug } : {}),
    });
    return sorted ? sortByIndex(views) : Object.values(views);
  });
};

export const appWithSpaceAtom = atomFamily((appId: string) =>
  atom<Promise<(kintoneAPI.App & { space: kintoneAPI.rest.space.GetSpaceResponse | null }) | null>>(
    async (get) => {
      const apps = await get(allKintoneAppsAtom);
      const app = apps.find((a) => a.appId === appId);
      if (!app) return null;

      if (!app.spaceId) {
        return { ...app, space: null };
      }

      const space = await withSpaceIdFallback({
        spaceId: app.spaceId,
        func: getSpace,
        funcParams: { id: app.spaceId },
      });
      return { ...app, space };
    }
  )
);
