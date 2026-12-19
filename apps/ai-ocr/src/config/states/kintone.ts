import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { collectLookupDestinationCodes, isWritableOcrFieldProperty } from '@/lib/ocr/field-schema';

/** 現在のアプリのフォームフィールド一覧（プレビュー環境） */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

/** ルックアップのコピー先フィールドコード集合 */
export const lookupDestinationCodesAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return collectLookupDestinationCodes(fields);
});

/** AI-OCRで値を書き込めるトップレベルフィールド一覧（自動計算・ルックアップ関連を除外） */
export const writableTopLevelFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  const lookupDestinations = get(lookupDestinationCodesAtom);
  return fields.filter((field) => isWritableOcrFieldProperty(field, lookupDestinations));
});

/** サブテーブルフィールド一覧 */
export const subtableFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (field): field is Extract<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }> =>
      field.type === 'SUBTABLE'
  );
});

/** 添付ファイルフィールド一覧 */
export const fileFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'FILE');
});

/** 自動マッピングの除外候補（トップレベル書き込み可能フィールド＋サブテーブル） */
export const autoExcludableFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  const lookupDestinations = get(lookupDestinationCodesAtom);
  return fields.filter(
    (field) => isWritableOcrFieldProperty(field, lookupDestinations) || field.type === 'SUBTABLE'
  );
});
