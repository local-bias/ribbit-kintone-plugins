import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, createCurrentAppFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { atom } from 'jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { INPUT_FIELD_TYPES, SEARCH_FIELD_TYPES } from '@/lib/scan-plan';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

/** 入力先にできるフィールド（サブテーブルの中は除く） */
export const inputFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => (INPUT_FIELD_TYPES as readonly string[]).includes(field.type));
});

/** 一致を調べるフィールドにできるもの */
export const searchFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => (SEARCH_FIELD_TYPES as readonly string[]).includes(field.type));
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
