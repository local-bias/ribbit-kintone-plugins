import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, createCurrentAppFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { atom } from 'jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

/** 大分類にできるフィールド（サブテーブルの外のドロップダウン・ラジオボタン） */
export const parentFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'DROP_DOWN' || field.type === 'RADIO_BUTTON');
});

/** 小分類にできるフィールド（サブテーブルの外のドロップダウン） */
export const childFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'DROP_DOWN');
});

const appLayoutAtom = atom<Promise<kintoneAPI.Layout>>(async (get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormLayoutState({ app, preview: true, guestSpaceId: GUEST_SPACE_ID, debug: isDev })
  );
});

/** 要素IDが付いたスペースフィールド */
export const appSpaceIdsAtom = atom<Promise<string[]>>(async (get) => {
  const layout = await get(appLayoutAtom);
  return flatLayout(layout)
    .filter((field): field is kintoneAPI.layout.Spacer => field.type === 'SPACER')
    .map((space) => space.elementId)
    .filter((id): id is string => Boolean(id));
});
