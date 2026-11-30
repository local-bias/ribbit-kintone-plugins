import { getViews, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { filterColumnFields } from '@/lib/column-field';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 現在のアプリのフィールド一覧
 *
 * 取得元の Atom が解決済みであれば同期的に値を返すため、
 * 派生 Atom 側で不要なサスペンドが発生しない。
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

/** 全ビュー取得 */
export const allAppViewsAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  const { views } = await getViews({ app, preview: true, guestSpaceId: GUEST_SPACE_ID });
  return views;
});

/** カスタムビュー一覧 */
export const customViewsAtom = eagerAtom((get) => {
  const allViews = get(allAppViewsAtom);
  const filtered = Object.entries(allViews).filter(([, view]) => view.type === 'CUSTOM');
  return filtered.reduce<Record<string, kintoneAPI.view.Response>>(
    (acc, [name, view]) => ({ ...acc, [name]: view }),
    {}
  );
});

/** テキスト系フィールド（カード名用） */
export const titleFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) => field.type === 'SINGLE_LINE_TEXT' || field.type === 'MULTI_LINE_TEXT'
  );
});

/** カラム分類に使用できるフィールド（対応タイプは COLUMN_FIELD_TYPES を参照） */
export const statusFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return filterColumnFields(fields);
});

/** ユーザー選択フィールド（担当者用） */
export const userFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'USER_SELECT');
});

/** テキスト系フィールド（説明文用） */
export const descriptionFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      field.type === 'SINGLE_LINE_TEXT' ||
      field.type === 'MULTI_LINE_TEXT' ||
      field.type === 'RICH_TEXT'
  );
});

/** 数値フィールド（ソート順用） */
export const numberFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'NUMBER');
});

/** グループ化フィールド（2階層カラム用。カラムと同じフィールドタイプに対応） */
export const groupFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return filterColumnFields(fields);
});

/** 日付系フィールド（期限表示用） */
export const dateFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'DATE' || field.type === 'DATETIME');
});

/** 優先度系フィールド（選択式フィールドのみ） */
export const priorityFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'DROP_DOWN' || field.type === 'RADIO_BUTTON');
});

const CARD_DISPLAY_EXCLUDED_FIELD_TYPES = new Set<string>([
  'RECORD_NUMBER',
  'CREATOR',
  'CREATED_TIME',
  'MODIFIER',
  'UPDATED_TIME',
  'STATUS',
  'STATUS_ASSIGNEE',
  'CATEGORY',
]);

/** カードに追加表示可能なフィールド */
export const cardSelectableFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => !CARD_DISPLAY_EXCLUDED_FIELD_TYPES.has(field.type));
});
