import { getAppId, getViews, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { rbToast } from '@repo/design-system';
import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import { calendarAllDayState, calendarBackgroundEventState } from './plugin';

export const appFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
  debug: isDev,
});

export const dateTimeFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = ['DATETIME', 'DATE'];

  return fields.filter((field) => types.includes(field.type)) as (
    | kintoneAPI.property.DateTime
    | kintoneAPI.property.Date
  )[];
});

type TextFieldProperty =
  | kintoneAPI.property.SingleLineText
  | kintoneAPI.property.MultiLineText
  | kintoneAPI.property.RichText;

export const stringFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = [
    'SINGLE_LINE_TEXT',
    'MULTI_LINE_TEXT',
    'RICH_TEXT',
  ];

  return fields.filter((field) => types.includes(field.type)) as TextFieldProperty[];
});

/**
 * 繰り返し予定の情報(JSON)を保存できるフィールド。
 * RICH_TEXTはHTMLエディタでJSON文字列が壊れる可能性があるため除外する。
 */
export const recurrenceFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = ['SINGLE_LINE_TEXT', 'MULTI_LINE_TEXT'];

  return fields.filter((field) => types.includes(field.type)) as (
    | kintoneAPI.property.SingleLineText
    | kintoneAPI.property.MultiLineText
  )[];
});

/**
 * カレンダーに表示するタイトルとして使用できるフィールド
 *
 * 計算フィールドなど、カレンダーから入力はできないが表示に使いたいフィールドも含める
 */
export const displayTitleFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = [
    'SINGLE_LINE_TEXT',
    'MULTI_LINE_TEXT',
    'RICH_TEXT',
    'CALC',
    'NUMBER',
    'DROP_DOWN',
    'RADIO_BUTTON',
    'LINK',
  ];
  return fields.filter((field) => types.includes(field.type));
});

/** 同じ時刻の予定の並び順を決めるフィールドとして使用できるフィールド */
export const sortableFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = [
    'NUMBER',
    'CALC',
    'SINGLE_LINE_TEXT',
    'DROP_DOWN',
    'RADIO_BUTTON',
    'DATE',
    'DATETIME',
    'TIME',
  ];
  return fields.filter((field) => types.includes(field.type));
});

/**
 * 予定の担当者として使用できるフィールド
 *
 * ユーザー系のフィールドに限らず、会議室や車両などの値で絞り込めるよう選択肢・文字列のフィールドも含める
 */
export const assigneeFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = [
    'USER_SELECT',
    'CREATOR',
    'MODIFIER',
    'STATUS_ASSIGNEE',
    'ORGANIZATION_SELECT',
    'GROUP_SELECT',
    'DROP_DOWN',
    'RADIO_BUTTON',
    'CHECK_BOX',
    'MULTI_SELECT',
    'SINGLE_LINE_TEXT',
    'NUMBER',
    'CALC',
    'STATUS',
  ];
  return fields.filter((field) => types.includes(field.type));
});

export const checkboxFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  return fields.filter((field) => field.type === 'CHECK_BOX') as kintoneAPI.property.CheckBox[];
});

export const selectableFieldsAtom = eagerAtom((get) => {
  const fields = get(appFieldsAtom);
  const types: kintoneAPI.FieldPropertyType[] = ['CHECK_BOX', 'DROP_DOWN', 'RADIO_BUTTON'];

  return fields.filter((field) => types.includes(field.type)) as (
    | kintoneAPI.property.CheckBox
    | kintoneAPI.property.Dropdown
    | kintoneAPI.property.RadioButton
  )[];
});

const fetchedAppViewsAtom = atom<Promise<Record<string, kintoneAPI.view.Response>>>(async () => {
  try {
    const app = getAppId();
    if (!app) {
      throw new Error(t('config.error.fieldInfoNotFound'));
    }

    const { views } = await getViews({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    });

    return views;
  } catch {
    rbToast.error(t('config.error.viewInfoNotFound'));
    return {};
  }
});

const updatedAppViewsAtom = atom<Record<string, kintoneAPI.view.Response> | null>(null);

export const allAppViewsAtom = atom(
  async (get) => get(updatedAppViewsAtom) ?? (await get(fetchedAppViewsAtom)),
  (_, set, views: Record<string, kintoneAPI.view.Response>) => {
    set(updatedAppViewsAtom, views);
  }
);

export const customViewsAtom = atom(async (get) => {
  const allViews = await get(allAppViewsAtom);
  const filtered = Object.entries(allViews).filter(([, view]) => view.type === 'CUSTOM');
  return Object.fromEntries(filtered);
});

export const alldayOptionsAtom = eagerAtom((get) => {
  const allDayField = get(calendarAllDayState);
  const checkboxFields = get(checkboxFieldsAtom);

  if (!allDayField) {
    return [];
  }

  const field = checkboxFields.find((field) => field.code === allDayField);
  if (!field) {
    return [];
  }

  return Object.keys(field.options);
});

/** 背景イベント判定用のチェックボックスフィールドの選択肢 */
export const backgroundEventOptionsAtom = eagerAtom((get) => {
  const backgroundEventField = get(calendarBackgroundEventState);
  if (!backgroundEventField) {
    return [];
  }
  const field = get(checkboxFieldsAtom).find((field) => field.code === backgroundEventField);
  return field ? Object.keys(field.options) : [];
});
