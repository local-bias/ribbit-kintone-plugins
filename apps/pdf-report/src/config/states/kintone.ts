import { getAllApps, getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { fetchTemplateSummaries, type TemplateSummary } from '@/lib/template-repository';
import { commonConfigAtom } from './plugin';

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
 * テナント内の閲覧可能な全アプリ一覧（テンプレート管理アプリ選択用）
 */
export const allAppsAtom = atom(async (): Promise<kintoneAPI.App[]> => {
  try {
    return await getAllApps({ guestSpaceId: GUEST_SPACE_ID });
  } catch {
    return [];
  }
});

/**
 * 選択中のテンプレート管理アプリのフォームフィールド一覧
 */
export const templateAppFieldsAtom = atom(
  async (get): Promise<Record<string, kintoneAPI.FieldProperty>> => {
    const common = get(commonConfigAtom);
    const appId = common.templateApp.appId.trim();
    if (!appId) return {};
    try {
      const { properties } = await getFormFields({
        app: appId,
        guestSpaceId: GUEST_SPACE_ID,
      });
      return properties;
    } catch {
      return {};
    }
  }
);

/** テンプレート一覧の再取得トリガー用カウンタ */
export const templateListRefreshCountAtom = atom(0);

/**
 * テンプレート管理アプリ内のテンプレートレコード一覧
 */
export const templateSummariesAtom = atom(async (get): Promise<TemplateSummary[]> => {
  get(templateListRefreshCountAtom);
  const common = get(commonConfigAtom);
  if (!common.templateApp.appId.trim() || !common.templateApp.nameFieldCode.trim()) {
    return [];
  }
  try {
    return await fetchTemplateSummaries({
      templateApp: common.templateApp,
      guestSpaceId: GUEST_SPACE_ID,
    });
  } catch {
    return [];
  }
});
