import { getAppId, getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

export const appFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async () => {
  const app = getAppId();
  if (!app) {
    return [];
  }
  const { properties } = await getFormFields({
    app,
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
    debug: process.env.NODE_ENV === 'development',
  });

  const values = Object.values(properties);

  return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const subtableFieldsAtom = atom<Promise<kintoneAPI.property.Subtable[]>>(async (get) => {
  const fields = await get(appFieldsAtom);
  return fields.filter((field) => field.type === 'SUBTABLE') as kintoneAPI.property.Subtable[];
});
