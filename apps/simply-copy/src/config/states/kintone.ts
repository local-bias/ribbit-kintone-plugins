import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, createCurrentAppFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

const READONLY_FIELD_TYPES = new Set<kintoneAPI.FieldPropertyType>([
  'RECORD_NUMBER',
  'CREATOR',
  'CREATED_TIME',
  'MODIFIER',
  'UPDATED_TIME',
  'STATUS',
  'CALC',
  'REFERENCE_TABLE',
]);

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

export const destinationFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => !READONLY_FIELD_TYPES.has(field.type));
});

export const currentAppLayoutAtom = atom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormLayoutState({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});
