import { getAllApps, getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { type Atom, atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { fetchTemplateSummaries, type TemplateSummary } from '@/lib/template-repository';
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
const EMPTY_TEMPLATE_SUMMARIES: TemplateSummary[] = [];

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

/** 閲覧可能な全アプリ一覧の再取得トリガー（自動作成直後に一覧を更新する） */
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

/** テンプレート管理アプリのフィールド一覧の再取得トリガー用カウンタ */
export const templateAppFieldsRefreshCountAtom = atom(0);

/**
 * ストアスコープで保持するテンプレート管理アプリフィールド取得キャッシュ。
 * モジュールグローバル変数にしないことで、複数ストア間（テスト等）の干渉を防ぐ。
 */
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
          // 一時的な通信エラーを永続キャッシュせず、現在エントリと同一参照のときのみ削除する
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

/**
 * 選択中のテンプレート管理アプリのフォームフィールド一覧（エラー状態付き）。
 * `templateAppIdAtom`（プリミティブ文字列）と再取得カウンタのみに依存させ、
 * AI設定・フォント設定・他フィールドコードの変更で再評価・再Suspendしないようにする。
 */
export const templateAppFieldsResultAtom = atom((get) => {
  const refreshCount = get(templateAppFieldsRefreshCountAtom);
  const appId = get(templateAppIdAtom);
  if (!appId) {
    return EMPTY_FIELDS_RESULT;
  }
  const cache = get(templateAppFieldsCacheAtom);
  return get(getTemplateAppFieldsByIdAtom(cache, refreshCount, appId));
});

/**
 * 選択中のテンプレート管理アプリのフォームフィールド一覧
 */
export const templateAppFieldsAtom = atom((get) => {
  const result = get(templateAppFieldsResultAtom);
  if (result instanceof Promise) {
    return result.then((resolved) => resolved.properties);
  }
  return result.properties;
});

/** テンプレート一覧の再取得トリガー用カウンタ */
export const templateListRefreshCountAtom = atom(0);

/**
 * テンプレート一覧取得に必要な5項目のみをプリミティブ文字列化したクエリキー。
 * フォント・AI・schemaFieldCode 等の変更では値が変わらず、不要な再取得を抑止する。
 */
const templateSummaryQueryKeyAtom = atom((get) => {
  const templateApp = get(templateAppConfigAtom);
  const appId = templateApp.appId.trim();
  const nameFieldCode = templateApp.nameFieldCode.trim();
  if (!appId || !nameFieldCode) {
    return '';
  }
  return JSON.stringify([
    appId,
    nameFieldCode,
    templateApp.basePdfFieldCode.trim(),
    templateApp.continuationPdfFieldCode.trim(),
    templateApp.fontFieldCode.trim(),
  ]);
});

const templateSummariesCacheAtom = atom(() => ({
  refreshCount: -1,
  map: new Map<string, Atom<Promise<TemplateSummary[]>>>(),
}));

const getTemplateSummariesRequestAtom = (
  cache: { refreshCount: number; map: Map<string, Atom<Promise<TemplateSummary[]>>> },
  refreshCount: number,
  queryKey: string
): Atom<Promise<TemplateSummary[]>> => {
  if (cache.refreshCount !== refreshCount) {
    cache.map.clear();
    cache.refreshCount = refreshCount;
  }
  let cached = cache.map.get(queryKey);
  if (!cached) {
    const created: Atom<Promise<TemplateSummary[]>> = atom(async (): Promise<TemplateSummary[]> => {
      const [appId, nameFieldCode, basePdfFieldCode, continuationPdfFieldCode, fontFieldCode] =
        JSON.parse(queryKey) as [string, string, string, string, string];
      try {
        return await fetchTemplateSummaries({
          templateApp: {
            appId,
            nameFieldCode,
            basePdfFieldCode,
            continuationPdfFieldCode,
            fontFieldCode,
          },
          guestSpaceId: GUEST_SPACE_ID,
        });
      } catch {
        if (cache.map.get(queryKey) === created) {
          cache.map.delete(queryKey);
        }
        return EMPTY_TEMPLATE_SUMMARIES;
      }
    });
    cached = created;
    cache.map.set(queryKey, cached);
  }
  return cached;
};

/**
 * テンプレート管理アプリ内のテンプレートレコード一覧
 */
export const templateSummariesAtom = atom((get) => {
  const refreshCount = get(templateListRefreshCountAtom);
  const queryKey = get(templateSummaryQueryKeyAtom);
  if (!queryKey) {
    return EMPTY_TEMPLATE_SUMMARIES;
  }
  const cache = get(templateSummariesCacheAtom);
  return get(getTemplateSummariesRequestAtom(cache, refreshCount, queryKey));
});
