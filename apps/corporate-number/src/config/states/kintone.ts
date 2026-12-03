import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, appFormLayoutState, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';

const isNotLookupField = (field: kintoneAPI.FieldProperty): boolean =>
  !('lookup' in field && Boolean(field.lookup));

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

/** 文字列（1行）フィールド一覧（ルックアップフィールド除外） */
export const singleLineTextFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'SINGLE_LINE_TEXT' && isNotLookupField(field));
});

/** 文字列（1行・複数行）フィールド一覧（ルックアップフィールド除外） */
export const textFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      (field.type === 'SINGLE_LINE_TEXT' || field.type === 'MULTI_LINE_TEXT') &&
      isNotLookupField(field)
  );
});

/** 文字列（1行）・ドロップダウン・ラジオボタン フィールド一覧（ステータス・都道府県・種別用） */
export const selectableOrTextFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      (field.type === 'SINGLE_LINE_TEXT' ||
        field.type === 'DROP_DOWN' ||
        field.type === 'RADIO_BUTTON') &&
      isNotLookupField(field)
  );
});

/** 日付・文字列（1行）フィールド一覧（ルックアップフィールド除外） */
export const dateOrTextFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      (field.type === 'DATE' || field.type === 'SINGLE_LINE_TEXT') && isNotLookupField(field)
  );
});

/** 日時・日付・文字列（1行）フィールド一覧（ルックアップフィールド除外） */
export const dateTimeOrDateOrTextFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      (field.type === 'DATETIME' || field.type === 'DATE' || field.type === 'SINGLE_LINE_TEXT') &&
      isNotLookupField(field)
  );
});

/** 現在のアプリのフォームレイアウトから抽出したスペース要素ID一覧 */
export const currentAppSpaceElementIdsAtom = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  const layout = get(
    appFormLayoutState({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
  const elements = flatLayout(layout);
  const ids = new Set<string>();
  for (const el of elements) {
    if (el.type === 'SPACER' && el.elementId) {
      ids.add(el.elementId);
    }
  }
  return Array.from(ids).sort((a, b) => a.localeCompare(b, 'ja'));
});
