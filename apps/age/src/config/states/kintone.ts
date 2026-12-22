import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

const DATE_FIELD_TYPES = new Set(['DATE', 'DATETIME']);
const DESTINATION_FIELD_TYPES = new Set([
  'NUMBER',
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
]);

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

export const dateFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => DATE_FIELD_TYPES.has(field.type));
});

export const destinationFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => DESTINATION_FIELD_TYPES.has(field.type));
});
