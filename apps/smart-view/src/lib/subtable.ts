import type { kintoneAPI } from '@konomi-app/kintone-utilities';

export type SubtableFieldInfo = Readonly<{
  subtableCode: string;
  subtableLabel: string;
  fieldCode: string;
  fieldLabel: string;
  property: kintoneAPI.FieldProperty;
}>;

type SubtableProperty = kintoneAPI.property.Subtable;

export const isSubtableProperty = (
  property: kintoneAPI.FieldProperty | null | undefined
): property is SubtableProperty => property?.type === 'SUBTABLE';

export const getSubtableFieldInfos = (
  properties: kintoneAPI.FieldProperties
): SubtableFieldInfo[] =>
  Object.values(properties).flatMap((property) => {
    if (!isSubtableProperty(property)) {
      return [];
    }
    return Object.values(property.fields).map((field) => ({
      subtableCode: property.code,
      subtableLabel: property.label,
      fieldCode: field.code,
      fieldLabel: field.label,
      property: field as kintoneAPI.FieldProperty,
    }));
  });

export const getSubtableFieldInfoMap = (
  properties: kintoneAPI.FieldProperties
): ReadonlyMap<string, SubtableFieldInfo> =>
  new Map(getSubtableFieldInfos(properties).map((field) => [field.fieldCode, field]));

export const findSubtableFieldInfo = (
  properties: kintoneAPI.FieldProperties,
  fieldCode: string
): SubtableFieldInfo | null => {
  for (const property of Object.values(properties)) {
    if (!isSubtableProperty(property)) {
      continue;
    }
    const field = property.fields[fieldCode];
    if (field) {
      return {
        subtableCode: property.code,
        subtableLabel: property.label,
        fieldCode: field.code,
        fieldLabel: field.label,
        property: field as kintoneAPI.FieldProperty,
      };
    }
  }
  return null;
};

export const getRecordFieldCodeForViewField = (
  properties: kintoneAPI.FieldProperties,
  fieldCode: string
): string => findSubtableFieldInfo(properties, fieldCode)?.subtableCode ?? fieldCode;
