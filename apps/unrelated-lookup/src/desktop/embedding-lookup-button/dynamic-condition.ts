import { getYuruChara, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { DynamicCondition } from '@/lib/dynamic-condition';
import { isDateFieldType, isNumberFieldType } from '@/lib/dynamic-condition';
import type { PluginCondition } from '@/schema/plugin-config';

type ComparableField = { type: string; value: unknown };

const getTextValues = (value: unknown): string[] => {
  if (value === null || value === undefined) {
    return [];
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return [String(value)];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => getTextValues(item));
  }
  if (typeof value === 'object') {
    const maybeEntity = value as { code?: unknown; name?: unknown };
    const texts = [maybeEntity.code, maybeEntity.name].flatMap((item) => getTextValues(item));
    return texts.length ? texts : [String(value)];
  }
  return [String(value)];
};

const getFieldTextValues = (field: ComparableField) => getTextValues(field.value);

const hasFilteringValue = (field: ComparableField) =>
  getFieldTextValues(field).some((value) => value !== '');

const normalizeText = (value: string, condition: PluginCondition) =>
  getYuruChara(value, {
    isCaseSensitive: condition.isCaseSensitive,
    isKatakanaSensitive: condition.isKatakanaSensitive,
    isZenkakuEisujiSensitive: condition.isZenkakuEisujiSensitive,
    isHankakuKatakanaSensitive: condition.isHankakuKatakanaSensitive,
  });

const getNormalizedTextValues = (field: ComparableField, condition: PluginCondition) =>
  getFieldTextValues(field).map((value) => normalizeText(value, condition));

const getNumberValue = (field: ComparableField) => {
  const value = getFieldTextValues(field).find((text) => text !== '');
  if (value === undefined) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const getDateValue = (field: ComparableField) => {
  const value = getFieldTextValues(field).find((text) => text !== '');
  if (!value) {
    return null;
  }
  if (field.type === 'TIME') {
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value);
    if (!match) {
      return null;
    }
    const [, hours, minutes, seconds = '0'] = match;
    return Number(hours) * 60 * 60 + Number(minutes) * 60 + Number(seconds);
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
};

const compareText = (
  srcField: ComparableField,
  dstField: ComparableField,
  condition: PluginCondition,
  mode: 'equal' | 'include'
) => {
  if (!hasFilteringValue(dstField)) {
    return null;
  }
  const srcValues = getNormalizedTextValues(srcField, condition);
  const dstValues = getNormalizedTextValues(dstField, condition).filter((value) => value !== '');
  if (!dstValues.length) {
    return null;
  }
  if (mode === 'equal') {
    return srcValues.some((srcValue) => dstValues.some((dstValue) => srcValue === dstValue));
  }
  return srcValues.some((srcValue) => dstValues.some((dstValue) => srcValue.includes(dstValue)));
};

const compareNumber = (
  srcField: ComparableField,
  dstField: ComparableField,
  operator: DynamicCondition['type']
) => {
  if (!hasFilteringValue(dstField)) {
    return null;
  }
  const srcValue = getNumberValue(srcField);
  const dstValue = getNumberValue(dstField);
  if (srcValue === null || dstValue === null) {
    return null;
  }
  switch (operator) {
    case 'greater':
      return srcValue > dstValue;
    case 'greaterOrEqual':
      return srcValue >= dstValue;
    case 'less':
      return srcValue < dstValue;
    case 'lessOrEqual':
      return srcValue <= dstValue;
    default:
      return null;
  }
};

const compareDate = (
  srcField: ComparableField,
  dstField: ComparableField,
  operator: DynamicCondition['type']
) => {
  if (!hasFilteringValue(dstField)) {
    return null;
  }
  const srcValue = getDateValue(srcField);
  const dstValue = getDateValue(dstField);
  if (srcValue === null || dstValue === null) {
    return null;
  }
  switch (operator) {
    case 'dateAfter':
      return srcValue > dstValue;
    case 'dateAfterOrEqual':
      return srcValue >= dstValue;
    case 'dateBefore':
      return srcValue < dstValue;
    case 'dateBeforeOrEqual':
      return srcValue <= dstValue;
    default:
      return null;
  }
};

const compareEqual = (
  srcField: ComparableField,
  dstField: ComparableField,
  condition: PluginCondition
) => {
  if (isNumberFieldType(srcField.type) && isNumberFieldType(dstField.type)) {
    const srcValue = getNumberValue(srcField);
    const dstValue = getNumberValue(dstField);
    if (srcValue !== null && dstValue !== null) {
      return srcValue === dstValue;
    }
  }
  if (isDateFieldType(srcField.type) && isDateFieldType(dstField.type)) {
    const srcValue = getDateValue(srcField);
    const dstValue = getDateValue(dstField);
    if (srcValue !== null && dstValue !== null) {
      return srcValue === dstValue;
    }
  }
  return compareText(srcField, dstField, condition, 'equal');
};

const fallbackResult = (result: boolean | null) => result ?? true;

export const getDynamicConditionDstField = (params: {
  condition: PluginCondition;
  dynamicCondition: DynamicCondition;
  record: kintoneAPI.RecordData | undefined;
  rowIndex?: number;
}): ComparableField | null => {
  const { condition, dynamicCondition, record, rowIndex } = params;
  if (!record) {
    return null;
  }
  if (dynamicCondition.conditionType === 'insubtableField') {
    if (condition.type !== 'subtable' || rowIndex === undefined) {
      return null;
    }
    const subtable = record[condition.dstSubtableFieldCode];
    if (!subtable || subtable.type !== 'SUBTABLE') {
      return null;
    }
    return subtable.value[rowIndex]?.value[dynamicCondition.dstAppInsubtableFieldCode] ?? null;
  }
  return record[dynamicCondition.dstAppFieldCode] ?? null;
};

export const evaluateDynamicCondition = (params: {
  condition: PluginCondition;
  dynamicCondition: DynamicCondition;
  srcField: ComparableField | null;
  dstField: ComparableField | null;
  groupMembershipResult?: boolean | null;
}) => {
  const { condition, dynamicCondition, srcField, dstField, groupMembershipResult } = params;
  if (!srcField || !dstField) {
    return true;
  }

  if (groupMembershipResult !== undefined) {
    switch (dynamicCondition.type) {
      case 'equal':
      case 'include':
        return fallbackResult(groupMembershipResult);
      case 'notEqual':
      case 'exclude':
        return fallbackResult(groupMembershipResult === null ? null : !groupMembershipResult);
      default:
        return true;
    }
  }

  switch (dynamicCondition.type) {
    case 'equal':
      return fallbackResult(compareEqual(srcField, dstField, condition));
    case 'notEqual': {
      const result = compareEqual(srcField, dstField, condition);
      return fallbackResult(result === null ? null : !result);
    }
    case 'include':
      return fallbackResult(compareText(srcField, dstField, condition, 'include'));
    case 'exclude': {
      const result = compareText(srcField, dstField, condition, 'include');
      return fallbackResult(result === null ? null : !result);
    }
    case 'greater':
    case 'greaterOrEqual':
    case 'less':
    case 'lessOrEqual':
      return fallbackResult(compareNumber(srcField, dstField, dynamicCondition.type));
    case 'dateAfter':
    case 'dateAfterOrEqual':
    case 'dateBefore':
    case 'dateBeforeOrEqual':
      return fallbackResult(compareDate(srcField, dstField, dynamicCondition.type));
  }
};

export const getDynamicConditionDisplayValue = (field: ComparableField) =>
  getFieldTextValues(field)
    .filter((value) => value !== '')
    .join(', ');
