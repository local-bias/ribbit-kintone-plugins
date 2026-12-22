import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

export const subtableFieldsAtom = atom<Promise<kintoneAPI.property.Subtable[]>>(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field): field is kintoneAPI.property.Subtable => field.type === 'SUBTABLE');
});
