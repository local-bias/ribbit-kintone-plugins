import { getAppId, getFormFields, getFormLayout } from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { getUserDefinedFields } from '@/lib/kintone-api';
import { buildFormLayoutCatalog } from '@/lib/layout';

export const appFieldsAtom = atom(async () => {
  const properties = await getUserDefinedFields({ preview: true, guestSpaceId: GUEST_SPACE_ID });

  const values = Object.values(properties);

  return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const appFormPropertiesAtom = atom(async () => {
  const app = getAppId();
  if (!app) {
    throw new Error('アプリのフィールド情報が取得できませんでした');
  }

  const { properties } = await getFormFields({ app, preview: true, guestSpaceId: GUEST_SPACE_ID });
  return properties;
});

export const appLayoutAtom = atom(async () => {
  const app = getAppId();
  if (!app) {
    throw new Error('アプリのレイアウト情報が取得できませんでした');
  }

  const { layout } = await getFormLayout({ app, preview: true, guestSpaceId: GUEST_SPACE_ID });
  return layout;
});

export const appLayoutCatalogAtom = eagerAtom((get) => {
  const layout = get(appLayoutAtom);
  const properties = get(appFormPropertiesAtom);
  return buildFormLayoutCatalog(layout, properties);
});

export const appGroupsAtom = eagerAtom((get) => get(appLayoutCatalogAtom).groups);

export const appLabelsAtom = eagerAtom((get) => get(appLayoutCatalogAtom).labels);

export const appSpacesAtom = eagerAtom((get) => get(appLayoutCatalogAtom).spaces);
