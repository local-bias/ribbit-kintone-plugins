import { getViews, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, createAllKintoneAppsAtom, currentAppIdAtom } from '@repo/jotai';
import { sortByIndex } from '@repo/utils';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { getConditionPropertyAtom } from './plugin';

const EXCLUDED_GENERAL_FIELD_TYPES = new Set<string>([
  'SUBTABLE',
  'FILE',
  'REFERENCE_TABLE',
  'SPACER',
  'HR',
  'LABEL',
  'GROUP',
]);

const isSelectableField = (field: kintoneAPI.FieldProperty): boolean =>
  !EXCLUDED_GENERAL_FIELD_TYPES.has(field.type);

/** 現在のアプリのフォームフィールド一覧（プレビュー環境） */
export const currentAppFieldsAtom = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormFieldsAtom({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

/** 現在のアプリで照合・表示に選択可能なフィールド */
export const sourceSelectableFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(isSelectableField);
});

/** 現在のアプリで書き戻しステータス先に使えるフィールド */
export const writebackStatusFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (f) =>
      f.type === 'SINGLE_LINE_TEXT' ||
      f.type === 'DROP_DOWN' ||
      f.type === 'RADIO_BUTTON' ||
      f.type === 'MULTI_LINE_TEXT'
  );
});

/** 現在のアプリで書き戻し数値先に使えるフィールド */
export const writebackNumberFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((f) => f.type === 'NUMBER' || f.type === 'SINGLE_LINE_TEXT');
});

/** 現在のアプリで書き戻し日時先に使えるフィールド */
export const writebackDateFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter(
    (f) => f.type === 'DATETIME' || f.type === 'DATE' || f.type === 'SINGLE_LINE_TEXT'
  );
});

/** 全アプリ一覧（ゲストスペース考慮） */
export const allAppsAtom = createAllKintoneAppsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  debug: false,
  sortByAppId: true,
});

/** 現在のアプリのカスタムビュー一覧 */
export const allAppViewsAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  const { views } = await getViews({ app, preview: true, guestSpaceId: GUEST_SPACE_ID });
  return views;
});

export const customViewsAtom = eagerAtom((get) => {
  const allViews = get(allAppViewsAtom);
  return sortByIndex(
    Object.entries(allViews)
      .filter(([, view]) => view.type === 'CUSTOM')
      .map(([name, view]) => ({ name, view, index: view.index }))
  ).map(({ name, view }) => [name, view] as const);
});

const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const historySaveAtom = getConditionPropertyAtom('historySave');

/** 選択中の照合先アプリのフィールド一覧 */
export const targetAppFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const targetAppId = get(targetAppIdAtom);
  if (!targetAppId) {
    return [];
  }
  const fields = await get(
    appFormFieldsAtom({
      app: targetAppId,
      guestSpaceId: GUEST_SPACE_ID,
      preview: false,
    })
  );
  return fields.filter(isSelectableField);
});

/** 選択中の照合履歴アプリのフィールド一覧 */
export const historyAppFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const historySave = get(historySaveAtom);
  if (!historySave.appId) {
    return [];
  }
  const fields = await get(
    appFormFieldsAtom({
      app: historySave.appId,
      guestSpaceId: GUEST_SPACE_ID,
      preview: false,
    })
  );
  return fields.filter(isSelectableField);
});

export const historyAppNumberFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const fields = await get(historyAppFieldsAtom);
  return fields.filter((f) => f.type === 'NUMBER' || f.type === 'SINGLE_LINE_TEXT');
});

export const historyAppTextFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const fields = await get(historyAppFieldsAtom);
  return fields.filter((f) => f.type === 'SINGLE_LINE_TEXT' || f.type === 'MULTI_LINE_TEXT');
});

export const historyAppDateFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const fields = await get(historyAppFieldsAtom);
  return fields.filter(
    (f) => f.type === 'DATETIME' || f.type === 'DATE' || f.type === 'SINGLE_LINE_TEXT'
  );
});
