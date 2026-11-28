import {
  getAllApps,
  getAppId,
  getFormFields,
  getSpace,
  type kintoneAPI,
  withSpaceIdFallback,
} from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { eagerAtom } from 'jotai-eager';
import { atomFamily } from 'jotai-family';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { dstSubtableFieldCodeAtom, srcAppIdAtom } from './plugin';

const dynamicFilterFieldTypes = [
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'LINK',
  'NUMBER',
  'CALC',
  'DATE',
  'DATETIME',
  'TIME',
  'RADIO_BUTTON',
  'DROP_DOWN',
  'CHECK_BOX',
  'MULTI_SELECT',
  'CREATOR',
  'MODIFIER',
  'STATUS_ASSIGNEE',
  'USER_SELECT',
  'GROUP_SELECT',
  'ORGANIZATION_SELECT',
  'STATUS',
  'RECORD_NUMBER',
  'CREATED_TIME',
  'UPDATED_TIME',
] as const;

const isDynamicFilterField = (field: { type: string }) =>
  dynamicFilterFieldTypes.includes(field.type as (typeof dynamicFilterFieldTypes)[number]);

const currentAppIdAtom = atom<number>(() => {
  const appId = getAppId();
  if (!appId) {
    throw new Error('アプリIDが取得できませんでした');
  }
  return appId;
});

/**
 * ユーザーがアクセス可能な全てのアプリの情報を取得するAtom
 */
export const kintoneAppsAtom = atom(() => {
  return getAllApps({ guestSpaceId: GUEST_SPACE_ID, debug: !isProd });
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

/**
 * ユーザーがアクセス可能な全てのスペースの情報を取得するAtom
 */
export const kintoneSpacesAtom = atom<Promise<kintoneAPI.rest.space.GetSpaceResponse[]>>(
  async (get) => {
    const apps = await get(kintoneAppsAtom);
    const spaceIds = [
      ...new Set(apps.filter((app) => app.spaceId).map<string>((app) => app.spaceId as string)),
    ];

    const spaces: kintoneAPI.rest.space.GetSpaceResponse[] = [];
    for (const id of spaceIds) {
      try {
        const space = await withSpaceIdFallback({
          spaceId: id,
          func: getSpace,
          funcParams: { id, debug: !isProd },
        });
        spaces.push(space);
      } catch (error) {
        console.error(`スペース情報の取得に失敗しました: ${id}`, error);
      }
    }

    return spaces;
  }
);

/**
 * ユーザーがアクセス可能な全てのゲストスペースの情報を取得するAtom
 */
export const kintoneGuestSpacesAtom = eagerAtom((get) => {
  const spaces = get(kintoneSpacesAtom);
  return spaces.filter((space) => space.isGuest);
});

export const appFormFieldsAtom = atomFamily(
  (params: { appId: string | number; spaceId?: string | number; preview?: boolean }) =>
    atom<Promise<kintoneAPI.FieldProperty[]>>(async () => {
      const { properties } = await getFormFields({
        app: params.appId,
        preview: params.preview,
        guestSpaceId: params.spaceId,
        debug: !isProd,
      });

      const values = Object.values(properties);
      return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
    }),
  (a, b) =>
    String(a.appId) === String(b.appId) &&
    String(a.spaceId ?? '') === String(b.spaceId ?? '') &&
    !!a.preview === !!b.preview
);

export const dstAppPropertiesState = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  return get(appFormFieldsAtom({ appId: app, preview: true, spaceId: GUEST_SPACE_ID }));
});

export const dstAppDynamicFilterPropertiesAtom = eagerAtom((get) => {
  const properties = get(dstAppPropertiesState);
  return properties.filter(isDynamicFilterField);
});

export const copyableDstAppPropertiesAtom = eagerAtom((get) => {
  const properties = get(dstAppPropertiesState);
  return properties.filter(
    (field) =>
      field.type !== 'SUBTABLE' && field.type !== 'GROUP' && field.type !== 'REFERENCE_TABLE'
  );
});

export const targetDstAppPropertiesState = eagerAtom((get) => {
  const properties = get(copyableDstAppPropertiesAtom);
  return properties.filter((field) => field.type === 'SINGLE_LINE_TEXT' || field.type === 'NUMBER');
});

export const dstAppSubtablePropertiesState = eagerAtom((get) => {
  const properties = get(dstAppPropertiesState);
  return properties.filter((field) => field.type === 'SUBTABLE');
});

/**
 * 指定されたサブテーブルフィールドコードに対応するフィールド一覧を取得するAtom
 *
 * フィールド一覧はラベルの昇順にソートされ、該当するサブテーブルがない場合は空配列を返します
 *
 * @returns サブテーブル内のフィールド情報の配列
 */
const dstAppInsubtablePropertiesAtom = eagerAtom((get) => {
  const fieldCode = get(dstSubtableFieldCodeAtom);
  if (!fieldCode) {
    return [];
  }

  const subtableProperties = get(dstAppSubtablePropertiesState);
  const subtable = subtableProperties.find((field) => field.code === fieldCode);
  if (!subtable) {
    return [];
  }

  return Object.values(subtable.fields).sort((a, b) =>
    a.label.localeCompare(b.label, 'ja')
  ) as kintoneAPI.property.InSubtable[];
});

export const copyDestinationDstAppInsubtablePropertiesAtom = eagerAtom((get) => {
  const insubtableProperties = get(dstAppInsubtablePropertiesAtom);
  const allowedTypes: kintoneAPI.field.InSubtable['type'][] = [
    'SINGLE_LINE_TEXT',
    'NUMBER',
    'DATE',
    'DATETIME',
    'TIME',
    'DROP_DOWN',
    'RADIO_BUTTON',
  ];

  const filtered = insubtableProperties.filter((field) => allowedTypes.includes(field.type));
  return Object.values(filtered).sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const targetDstAppInsubtablePropertiesState = eagerAtom((get) => {
  const insubtableProperties = get(dstAppInsubtablePropertiesAtom);
  const filtered = insubtableProperties.filter(
    (field) => field.type === 'SINGLE_LINE_TEXT' || field.type === 'NUMBER'
  );
  return Object.values(filtered).sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const dstAppDynamicFilterInsubtablePropertiesAtom = eagerAtom((get) => {
  const insubtableProperties = get(dstAppInsubtablePropertiesAtom);
  return insubtableProperties
    .filter(isDynamicFilterField)
    .sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

/**
 * 所属スペースが不明なアプリのフィールド情報を、スペース情報を考慮して取得するAtom
 */
const spaceInferredAppPropertiesAtom = atomFamily(
  (appId: string | number) =>
    atom(async (get) => {
      if (!appId) {
        return [];
      }
      const app = await get(kintoneAppAtom(appId));
      if (!app) {
        return [];
      }

      const spaces = await get(kintoneGuestSpacesAtom);
      const guestSpaceId = spaces.find((space) => space.id === app.spaceId)?.id;

      const properties = await get(appFormFieldsAtom({ appId, spaceId: guestSpaceId }));
      return properties.filter(
        (field) =>
          field.type !== 'SUBTABLE' && field.type !== 'GROUP' && field.type !== 'REFERENCE_TABLE'
      );
    }),
  (a, b) => String(a) === String(b)
);

export const srcAppPropertiesState = atom<Promise<kintoneAPI.FieldProperty[]>>((get) => {
  const srcAppId = get(srcAppIdAtom);
  return get(spaceInferredAppPropertiesAtom(srcAppId));
});
