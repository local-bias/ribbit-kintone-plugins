import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { nanoid } from 'nanoid';
import { clone } from 'remeda';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { getFieldsWithoutIgnores } from '@/lib/kintone';
import { allKintoneAppsAtom, dstAppFieldsAtom } from './kintone';
import { validJoinConditionsAtom } from './plugin';

export type ViewFieldProperty = kintoneAPI.FieldProperty & {
  appName: string | null;
  joinConditionId: string | null;
};

/**
 * SUBTABLE フィールドはそれ自体(1 セル内表示・ミニグラフ用途)に加え、
 * 子フィールドを「親ラベル / 子ラベル」表記の独立した選択肢としても展開する。
 */
const expandSubtableFields = (fields: ViewFieldProperty[]): ViewFieldProperty[] =>
  fields.flatMap((field) => {
    if (field.type !== 'SUBTABLE') {
      return [field];
    }
    const subtableChildren = Object.values(field.fields).map<ViewFieldProperty>(
      (subtableField) => ({
        ...(subtableField as kintoneAPI.FieldProperty),
        id: nanoid(),
        label: `${field.label} / ${subtableField.label}`,
        appName: field.appName,
        joinConditionId: field.joinConditionId,
      })
    );
    return [field, ...subtableChildren];
  });

export const appFieldsAtom = atom<Promise<ViewFieldProperty[]>>(async () => {
  const properties = await getFieldsWithoutIgnores({
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
  });

  const values = Object.values(properties).map((property) => ({
    ...property,
    appName: null,
    joinConditionId: null,
  }));

  return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const selectableViewFieldsAtom = atom<Promise<ViewFieldProperty[]>>(async (get) => {
  const rawViewFields = await get(appFieldsAtom);
  const viewFields = expandSubtableFields(clone(rawViewFields));
  const allKintoneApps = await get(allKintoneAppsAtom);
  const joinConditions = get(validJoinConditionsAtom);

  for (const joinCondition of joinConditions) {
    const dstApp = allKintoneApps.find((app) => app.appId === joinCondition.dstAppId);
    const dstFields = await get(dstAppFieldsAtom(joinCondition.dstAppId));
    viewFields.push(
      ...expandSubtableFields(
        dstFields.map((field) => ({
          ...field,
          id: nanoid(),
          label: dstApp ? `${field.label}` : field.label,
          appName: dstApp ? dstApp.name : null,
          joinConditionId: joinCondition.id,
        }))
      )
    );
  }

  !isProd && console.log({ viewFields });

  return viewFields;
});

/** 追加の検索フォームの対象として選択できるフィールドタイプ */
const EXTRACTED_INPUT_FIELD_TYPES: ReadonlySet<kintoneAPI.FieldPropertyType> = new Set([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RADIO_BUTTON',
  'DROP_DOWN',
  'CHECK_BOX',
  'MULTI_SELECT',
  'CALC',
  'NUMBER',
  'DATE',
  'DATETIME',
]);

const isExtractedInputField = (field: kintoneAPI.FieldProperty): boolean =>
  EXTRACTED_INPUT_FIELD_TYPES.has(field.type);

/**
 * 追加の検索フォームの対象として選択できるフィールド一覧
 *
 * 自アプリのフィールドに加え、結合設定で追加した結合先アプリのフィールドも含む。
 * 結合先アプリのフィールドには、表示フィールドと同様に appName / joinConditionId を付与する。
 */
export const extractedInputFieldsAtom = atom<Promise<ViewFieldProperty[]>>(async (get) => {
  const appFields = await get(appFieldsAtom);
  const fields = appFields.filter(isExtractedInputField);

  const allKintoneApps = await get(allKintoneAppsAtom);
  const joinConditions = get(validJoinConditionsAtom);

  for (const joinCondition of joinConditions) {
    const dstApp = allKintoneApps.find((app) => app.appId === joinCondition.dstAppId);
    const dstFields = await get(dstAppFieldsAtom(joinCondition.dstAppId));
    fields.push(
      ...dstFields.filter(isExtractedInputField).map<ViewFieldProperty>((field) => ({
        ...field,
        id: nanoid(),
        appName: dstApp ? dstApp.name : null,
        joinConditionId: joinCondition.id,
      }))
    );
  }

  return fields;
});
