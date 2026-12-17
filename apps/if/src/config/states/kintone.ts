import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

export const currentAppFieldsAtom = createCurrentAppFieldsAtom({ guestSpaceId: GUEST_SPACE_ID });

/** アプリ内のサブテーブル（テーブル）フィールド一覧 */
export const currentAppSubtableFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => field.type === 'SUBTABLE');
});
