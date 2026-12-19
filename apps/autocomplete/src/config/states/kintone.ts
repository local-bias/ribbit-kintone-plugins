import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  appFormFieldsAtom,
  createAllKintoneAppsAtom,
  createCurrentAppFieldsAtom,
} from '@repo/jotai';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { atomFamily } from 'jotai-family';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { getConditionPropertyAtom } from './plugin';

/**
 * ユーザーがアクセス可能な全てのアプリの情報を取得するAtom
 */
export const kintoneAppsAtom = createAllKintoneAppsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  debug: isDev,
});

/**
 * 指定されたアプリIDに対応するアプリ情報を取得するAtom
 *
 * @param appId アプリID
 * @returns アプリ情報
 */
export const kintoneAppAtom = atomFamily(
  (appId: string | number) =>
    eagerAtom((get) => {
      const apps = get(kintoneAppsAtom);
      return apps.find((app) => app.appId === appId);
    }),
  (a, b) => String(a) === String(b)
);

const TARGET_FIELD_TYPES: kintoneAPI.FieldPropertyType[] = [
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'LINK',
];

const currentAllFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
  debug: isDev,
});

export const appFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const values = await get(currentAllFieldsAtom);
  return values.filter((field) => TARGET_FIELD_TYPES.includes(field.type));
});

export const srcAppFieldsState = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const appId = get(getConditionPropertyAtom('srcAppId'));
  if (!appId) return [];

  return get(
    appFormFieldsAtom({
      app: appId,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    })
  );
});
