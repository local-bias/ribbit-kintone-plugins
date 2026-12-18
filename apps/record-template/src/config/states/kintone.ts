import {
  getAllApps,
  getFormFields,
  getFormLayout,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { type Atom, atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { extractSpaceElementIds } from '@/lib/kintone-layout';
import { filterTemplatableFormFields } from '@/lib/template-engine';
import { fetchTemplateList, type TemplateRecord } from '@/lib/template-repository';
import type { TemplateAppConfig } from '@/schema/plugin-config';
import { templateAppConfigAtom, templateAppIdAtom } from './plugin';

export type TemplateAppFieldsResult = Readonly<{
  properties: Record<string, kintoneAPI.FieldProperty>;
  error: boolean;
}>;

const EMPTY_FIELDS: Record<string, kintoneAPI.FieldProperty> = {};
const EMPTY_FIELDS_RESULT: TemplateAppFieldsResult = {
  properties: EMPTY_FIELDS,
  error: false,
};
const EMPTY_TEMPLATES: TemplateRecord[] = [];

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormFieldsAtom({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

/**
 * 現在のアプリのうち、テンプレート対象にできるフィールド一覧（読み取り専用・ルックアップコピー先・自動計算式付き文字列を除外）
 */
export const templatableCurrentAppFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return filterTemplatableFormFields(fields);
});

/**
 * 現在のアプリのフォームレイアウトに配置されたスペース要素ID一覧
 */
export const currentAppSpaceIdsAtom = atom(async (get): Promise<string[]> => {
  const app = get(currentAppIdAtom);
  try {
    const { layout } = await getFormLayout({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    });
    return extractSpaceElementIds(layout);
  } catch {
    return [];
  }
});

/** 閲覧可能な全アプリ一覧の再取得トリガー */
export const allAppsRefreshCountAtom = atom(0);

/**
 * テナント内の閲覧可能な全アプリ一覧（テンプレート管理アプリ選択用）
 */
export const allAppsAtom = atom(async (get): Promise<kintoneAPI.App[]> => {
  get(allAppsRefreshCountAtom);
  try {
    return await getAllApps({ guestSpaceId: GUEST_SPACE_ID });
  } catch {
    return [];
  }
});

/** テンプレート管理アプリのフィールド一覧の再取得トリガー */
export const templateAppFieldsRefreshCountAtom = atom(0);

const templateAppFieldsCacheAtom = atom(() => ({
  refreshCount: -1,
  map: new Map<string, Atom<Promise<TemplateAppFieldsResult>>>(),
}));

const getTemplateAppFieldsByIdAtom = (
  cache: { refreshCount: number; map: Map<string, Atom<Promise<TemplateAppFieldsResult>>> },
  refreshCount: number,
  appId: string
): Atom<Promise<TemplateAppFieldsResult>> => {
  if (cache.refreshCount !== refreshCount) {
    cache.map.clear();
    cache.refreshCount = refreshCount;
  }
  let cached = cache.map.get(appId);
  if (!cached) {
    const created: Atom<Promise<TemplateAppFieldsResult>> = atom(
      async (): Promise<TemplateAppFieldsResult> => {
        try {
          const { properties } = await getFormFields({
            app: appId,
            guestSpaceId: GUEST_SPACE_ID,
          });
          return { properties, error: false };
        } catch {
          if (cache.map.get(appId) === created) {
            cache.map.delete(appId);
          }
          return { properties: EMPTY_FIELDS, error: true };
        }
      }
    );
    cached = created;
    cache.map.set(appId, cached);
  }
  return cached;
};

export const templateAppFieldsResultAtom = atom((get) => {
  const refreshCount = get(templateAppFieldsRefreshCountAtom);
  const appId = get(templateAppIdAtom);
  if (!appId) {
    return EMPTY_FIELDS_RESULT;
  }
  const cache = get(templateAppFieldsCacheAtom);
  return get(getTemplateAppFieldsByIdAtom(cache, refreshCount, appId));
});

export const templateAppFieldsAtom = atom((get) => {
  const result = get(templateAppFieldsResultAtom);
  if (result instanceof Promise) {
    return result.then((resolved) => resolved.properties);
  }
  return result.properties;
});

/** テンプレート一覧の再取得トリガー */
export const templateListRefreshCountAtom = atom(0);

const templateListQueryKeyAtom = atom((get) => {
  const templateApp = get(templateAppConfigAtom);
  const currentAppId = String(get(currentAppIdAtom) ?? '');
  if (
    !templateApp.appId.trim() ||
    !templateApp.nameFieldCode.trim() ||
    !templateApp.dataFieldCode.trim()
  ) {
    return '';
  }
  return JSON.stringify([templateApp, currentAppId]);
});

const templateListCacheAtom = atom(() => ({
  refreshCount: -1,
  map: new Map<string, Atom<Promise<TemplateRecord[]>>>(),
}));

const getTemplateListRequestAtom = (
  cache: { refreshCount: number; map: Map<string, Atom<Promise<TemplateRecord[]>>> },
  refreshCount: number,
  queryKey: string
): Atom<Promise<TemplateRecord[]>> => {
  if (cache.refreshCount !== refreshCount) {
    cache.map.clear();
    cache.refreshCount = refreshCount;
  }
  let cached = cache.map.get(queryKey);
  if (!cached) {
    const created: Atom<Promise<TemplateRecord[]>> = atom(async (): Promise<TemplateRecord[]> => {
      const [templateApp, currentAppId] = JSON.parse(queryKey) as [TemplateAppConfig, string];
      try {
        return await fetchTemplateList({
          templateApp,
          currentAppId,
          guestSpaceId: GUEST_SPACE_ID,
        });
      } catch {
        if (cache.map.get(queryKey) === created) {
          cache.map.delete(queryKey);
        }
        return EMPTY_TEMPLATES;
      }
    });
    cached = created;
    cache.map.set(queryKey, cached);
  }
  return cached;
};

/**
 * テンプレート管理アプリ内のテンプレートレコード一覧（ダイレクト適用・既定自動適用の選択候補用）
 */
export const templateListAtom = atom((get) => {
  const refreshCount = get(templateListRefreshCountAtom);
  const queryKey = get(templateListQueryKeyAtom);
  if (!queryKey) {
    return EMPTY_TEMPLATES;
  }
  const cache = get(templateListCacheAtom);
  return get(getTemplateListRequestAtom(cache, refreshCount, queryKey));
});
