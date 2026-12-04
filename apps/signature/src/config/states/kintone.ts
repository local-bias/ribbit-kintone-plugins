import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, appFormLayoutState, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';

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
 * 添付ファイルフィールドのみを抽出した一覧
 */
export const currentAppFileFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'FILE') as kintoneAPI.property.File[];
});

/**
 * 現在のアプリのフォームレイアウト（プレビュー環境）
 */
export const currentAppFormLayoutAtom = atom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormLayoutState({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

/**
 * 要素IDが設定されているスペースフィールド一覧
 */
export const currentAppSpaceFieldsAtom = atom(async (get) => {
  const layout = await get(currentAppFormLayoutAtom);
  const fields = flatLayout(layout);
  const spacers = fields.filter((field) => field.type === 'SPACER') as kintoneAPI.layout.Spacer[];
  return spacers.filter((spacer) => Boolean(spacer.elementId));
});
