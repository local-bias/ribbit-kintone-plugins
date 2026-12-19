import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, createCurrentAppFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { atom } from 'jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';

export const appFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
  debug: isDev,
});

export const currentAppStringFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const fields = await get(appFieldsAtom);
  return fields.filter(
    (field) =>
      field.type === 'SINGLE_LINE_TEXT' ||
      field.type === 'MULTI_LINE_TEXT' ||
      field.type === 'RICH_TEXT'
  );
});

export const currentAppLayoutAtom = atom<Promise<kintoneAPI.Layout>>(async (get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormLayoutState({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    })
  );
});

export const flattenedCurrentAppLayoutFieldsAtom = atom<Promise<kintoneAPI.LayoutField[]>>(
  async (get) => {
    const layout = await get(currentAppLayoutAtom);
    return flatLayout(layout);
  }
);

export const currentAppSpacesAtom = atom<Promise<kintoneAPI.layout.Spacer[]>>(async (get) => {
  const fields = await get(flattenedCurrentAppLayoutFieldsAtom);
  const spaceFields = fields.filter(
    (field) => field.type === 'SPACER'
  ) as kintoneAPI.layout.Spacer[];
  const ids = spaceFields.filter((space) => space.elementId);
  return ids;
});
