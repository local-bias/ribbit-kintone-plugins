import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { KintoneFieldLike } from '@repo/design-system';
import { eagerAtom } from 'jotai-eager';
import { buildFieldSubtableCodeMap, currentAppFormFieldsAtom } from './form-fields';
import { targetFieldCodeAtom, targetSubtableCodeAtom } from './plugin';

export { buildFieldSubtableCodeMap, syncConditionsSubtableCode } from './form-fields';

const isDateCandidateField = (field: kintoneAPI.FieldProperty): boolean =>
  field.type === 'SINGLE_LINE_TEXT' ||
  field.type === 'MULTI_LINE_TEXT' ||
  field.type === 'RICH_TEXT' ||
  field.type === 'DATE' ||
  field.type === 'DATETIME';

const isAdjustmentBasisField = (field: kintoneAPI.FieldProperty): boolean =>
  field.type === 'SINGLE_LINE_TEXT' || field.type === 'NUMBER' || field.type === 'CALC';

const withSubtablePrefix = (
  subtable: kintoneAPI.property.Subtable,
  field: kintoneAPI.property.InSubtable
): kintoneAPI.FieldProperty => ({
  ...field,
  label: `[${subtable.label || subtable.code}] ${field.label}`,
});

const toGroupedFieldLike = (field: kintoneAPI.FieldProperty, group?: string): KintoneFieldLike => ({
  code: field.code,
  label: field.label || field.code,
  type: field.type,
  group,
});

/**
 * 対象フィールドの選択肢（トップレベル + 全サブテーブル内の対象型フィールド）を構築します。
 */
export const getTargetCandidateFields = (
  fields: kintoneAPI.FieldProperty[]
): kintoneAPI.FieldProperty[] => {
  const result: kintoneAPI.FieldProperty[] = [];
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      const innerFields = Object.values(field.fields)
        .filter(isDateCandidateField)
        .sort((a, b) => a.label.localeCompare(b.label, 'ja'))
        .map((inner) => withSubtablePrefix(field, inner));
      result.push(...innerFields);
    } else if (isDateCandidateField(field)) {
      result.push(field);
    }
  }
  return result;
};

/**
 * `FieldCombobox` のグループ見出し表示向けに、サブテーブル単位でグループ化した対象フィールド一覧を構築します。
 */
export const getGroupedTargetCandidateFields = (
  fields: kintoneAPI.FieldProperty[]
): KintoneFieldLike[] => {
  const result: KintoneFieldLike[] = [];
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      const groupName = field.label || field.code;
      const innerFields = Object.values(field.fields)
        .filter(isDateCandidateField)
        .sort((a, b) => a.label.localeCompare(b.label, 'ja'))
        .map((inner) => toGroupedFieldLike(inner, groupName));
      result.push(...innerFields);
    } else if (isDateCandidateField(field)) {
      result.push(toGroupedFieldLike(field));
    }
  }
  return result;
};

/**
 * 対象フィールドのスコープに応じた参照可能フィールド一覧を構築します。
 * - トップレベル対象時: トップレベルの条件一致フィールドのみ
 * - サブテーブル対象時: トップレベル + 同一サブテーブル内の条件一致フィールド
 */
export const getScopedCandidateFields = (
  fields: kintoneAPI.FieldProperty[],
  targetSubtableCode: string,
  predicate: (field: kintoneAPI.FieldProperty) => boolean
): kintoneAPI.FieldProperty[] => {
  const result: kintoneAPI.FieldProperty[] = [];
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      if (targetSubtableCode && field.code === targetSubtableCode) {
        const innerFields = Object.values(field.fields)
          .filter(predicate)
          .sort((a, b) => a.label.localeCompare(b.label, 'ja'))
          .map((inner) => withSubtablePrefix(field, inner));
        result.push(...innerFields);
      }
    } else if (predicate(field)) {
      result.push(field);
    }
  }
  return result;
};

/**
 * `FieldCombobox` のグループ見出し表示向けに、スコープに応じた参照可能フィールド一覧を構築します。
 */
export const getGroupedScopedCandidateFields = (
  fields: kintoneAPI.FieldProperty[],
  targetSubtableCode: string,
  predicate: (field: kintoneAPI.FieldProperty) => boolean
): KintoneFieldLike[] => {
  const result: KintoneFieldLike[] = [];
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      if (targetSubtableCode && field.code === targetSubtableCode) {
        const groupName = field.label || field.code;
        const innerFields = Object.values(field.fields)
          .filter(predicate)
          .sort((a, b) => a.label.localeCompare(b.label, 'ja'))
          .map((inner) => toGroupedFieldLike(inner, groupName));
        result.push(...innerFields);
      }
    } else if (predicate(field)) {
      result.push(toGroupedFieldLike(field));
    }
  }
  return result;
};

export const fieldSubtableCodeMapAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  return buildFieldSubtableCodeMap(fields);
});

export const selectedTargetSubtableCodeAtom = eagerAtom((get) => {
  const savedSubtableCode = get(targetSubtableCodeAtom);
  const targetFieldCode = get(targetFieldCodeAtom);
  const fields = get(currentAppFormFieldsAtom);
  const subtableMap = get(fieldSubtableCodeMapAtom);
  if (targetFieldCode) {
    const mapped = subtableMap.get(targetFieldCode);
    if (mapped !== undefined) {
      return mapped;
    }
    if (fields.some((field) => field.type !== 'SUBTABLE' && field.code === targetFieldCode)) {
      return '';
    }
  }
  return savedSubtableCode;
});

export const targetFieldComboboxItemsAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  return getGroupedTargetCandidateFields(fields);
});

export const basisDateFieldComboboxItemsAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  const targetSubtableCode = get(selectedTargetSubtableCodeAtom);
  return getGroupedScopedCandidateFields(fields, targetSubtableCode, isDateCandidateField);
});

export const adjustmentBasisFieldComboboxItemsAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  const targetSubtableCode = get(selectedTargetSubtableCodeAtom);
  return getGroupedScopedCandidateFields(fields, targetSubtableCode, isAdjustmentBasisField);
});

/**
 * 計算の適用条件（FieldConditionInput）で選択できるフィールド一覧を構築します。
 * `FieldConditionInput` は `SUBTABLE` 型を内部でグループ展開するため、
 * サブテーブル対象時はトップレベル + 同一サブテーブル（SUBTABLEごと）を返します。
 */
export const getConditionCandidateFields = (
  fields: kintoneAPI.FieldProperty[],
  targetSubtableCode: string
): kintoneAPI.FieldProperty[] => {
  return fields.filter((field) => {
    if (field.type === 'SUBTABLE') {
      return Boolean(targetSubtableCode) && field.code === targetSubtableCode;
    }
    return true;
  });
};

export const conditionCandidateFieldsAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  const targetSubtableCode = get(selectedTargetSubtableCodeAtom);
  return getConditionCandidateFields(fields, targetSubtableCode);
});

export const fieldLabelMapAtom = eagerAtom((get) => {
  const fields = get(currentAppFormFieldsAtom);
  const map = new Map<string, string>();
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      map.set(field.code, field.label || field.code);
      for (const inner of Object.values(field.fields)) {
        map.set(inner.code, inner.label || inner.code);
      }
    } else {
      map.set(field.code, field.label || field.code);
    }
  }
  return map;
});
