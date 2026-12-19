import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';

export const appFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
  debug: isDev,
});

export const subtableFieldsAtom = atom<Promise<kintoneAPI.property.Subtable[]>>(async (get) => {
  const fields = await get(appFieldsAtom);
  return fields.filter((field) => field.type === 'SUBTABLE') as kintoneAPI.property.Subtable[];
});
