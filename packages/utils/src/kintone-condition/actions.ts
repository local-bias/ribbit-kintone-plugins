/**
 * kintone フィールド条件から REST API クエリ文字列を構築する関数、
 * およびレコードに対して条件を評価する関数を提供する UI 非依存モジュール。
 */
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { escapeQueryValue } from '../kintone-query';
import {
  type DatePreset,
  type DateRelativeUnit,
  type DateValueCondition,
  type FieldConditionValue,
  isDateValueCondition,
  isGeneralValueCondition,
  isSelectValueCondition,
} from './types';

// ─── 内部ヘルパー ─────────────────────────────────────────────────────────────

type DateRange = {
  start: string;
  end: string;
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

function toDateString(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addLocalDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

/**
 * 月を加減算し、対象月に存在しない日付（例: 1/31 + 1ヶ月）は対象月の末日へ丸める。
 */
function addLocalMonths(date: Date, amount: number): Date {
  const totalMonths = date.getFullYear() * 12 + date.getMonth() + amount;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(date.getDate(), daysInTargetMonth);
  return new Date(targetYear, targetMonth, clampedDay);
}

function addLocalYears(date: Date, amount: number): Date {
  return addLocalMonths(date, amount * 12);
}

/** 月曜始まりの週範囲（月曜〜日曜）を返す */
function createWeekRange(date: Date): DateRange {
  const dayOfWeek = date.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addLocalDays(date, diffToMonday);
  const sunday = addLocalDays(monday, 6);
  return { start: toDateString(monday), end: toDateString(sunday) };
}

function createMonthRange(date: Date, offset: number): DateRange {
  const base = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return { start: toDateString(base), end: toDateString(end) };
}

function createYearRange(date: Date, offset: number): DateRange {
  const year = date.getFullYear() + offset;
  return {
    start: toDateString(new Date(year, 0, 1)),
    end: toDateString(new Date(year, 11, 31)),
  };
}

function createSingleDateRange(date: Date): DateRange {
  const formatted = toDateString(date);
  return { start: formatted, end: formatted };
}

/** DatePreset を kintone クエリの日付関数文字列に変換する */
function presetToQueryFunction(preset: DatePreset): string {
  switch (preset) {
    case 'today':
      return 'TODAY()';
    case 'yesterday':
      return 'YESTERDAY()';
    case 'tomorrow':
      return 'TOMORROW()';
    case 'lastWeek':
      return 'LAST_WEEK()';
    case 'thisWeek':
      return 'THIS_WEEK()';
    case 'nextWeek':
      return 'NEXT_WEEK()';
    case 'lastMonth':
      return 'LAST_MONTH()';
    case 'thisMonth':
      return 'THIS_MONTH()';
    case 'nextMonth':
      return 'NEXT_MONTH()';
    case 'lastYear':
      return 'LAST_YEAR()';
    case 'thisYear':
      return 'THIS_YEAR()';
    case 'nextYear':
      return 'NEXT_YEAR()';
  }
}

const RELATIVE_UNIT_TO_QUERY: Record<DateRelativeUnit, string> = {
  day: 'DAYS',
  month: 'MONTHS',
  year: 'YEARS',
};

function resolveDateQueryValue(condition: DateValueCondition): string {
  switch (condition.dateValueType) {
    case 'fixed':
      return `"${condition.dateValue}"`;
    case 'relative': {
      const offset = condition.dateRelativeValue || '0';
      const unit = RELATIVE_UNIT_TO_QUERY[condition.dateRelativeUnit];
      return `FROM_TODAY(${offset}, ${unit})`;
    }
    case 'preset':
      return presetToQueryFunction(condition.datePreset);
  }
}

function resolveDatePresetRange(preset: DatePreset): DateRange | null {
  const today = startOfLocalDay(new Date());

  switch (preset) {
    case 'today':
      return createSingleDateRange(today);
    case 'yesterday':
      return createSingleDateRange(addLocalDays(today, -1));
    case 'tomorrow':
      return createSingleDateRange(addLocalDays(today, 1));
    case 'lastWeek':
      return createWeekRange(addLocalDays(today, -7));
    case 'thisWeek':
      return createWeekRange(today);
    case 'nextWeek':
      return createWeekRange(addLocalDays(today, 7));
    case 'lastMonth':
      return createMonthRange(today, -1);
    case 'thisMonth':
      return createMonthRange(today, 0);
    case 'nextMonth':
      return createMonthRange(today, 1);
    case 'lastYear':
      return createYearRange(today, -1);
    case 'thisYear':
      return createYearRange(today, 0);
    case 'nextYear':
      return createYearRange(today, 1);
    default:
      return null;
  }
}

function resolveComparisonDateRange(condition: DateValueCondition): DateRange | null {
  switch (condition.dateValueType) {
    case 'fixed':
      return { start: condition.dateValue, end: condition.dateValue };
    case 'relative': {
      const today = startOfLocalDay(new Date());
      const offset = Number(condition.dateRelativeValue) || 0;
      switch (condition.dateRelativeUnit) {
        case 'day':
          return createSingleDateRange(addLocalDays(today, offset));
        case 'month':
          return createSingleDateRange(addLocalMonths(today, offset));
        case 'year':
          return createSingleDateRange(addLocalYears(today, offset));
        default:
          return null;
      }
    }
    case 'preset':
      return resolveDatePresetRange(condition.datePreset);
    default:
      return null;
  }
}

function evaluateDateCondition(
  datePart: string,
  conditionType: DateValueCondition['conditionType'],
  comparisonRange: DateRange
): boolean {
  switch (conditionType) {
    case 'dateEqual':
      return comparisonRange.start <= datePart && datePart <= comparisonRange.end;
    case 'dateNotEqual':
      return datePart < comparisonRange.start || comparisonRange.end < datePart;
    case 'dateBefore':
      return datePart < comparisonRange.start;
    case 'dateBeforeOrEqual':
      return datePart <= comparisonRange.end;
    case 'dateAfter':
      return comparisonRange.end < datePart;
    case 'dateAfterOrEqual':
      return comparisonRange.start <= datePart;
    default:
      return false;
  }
}

function extractDatePart(fieldValue: string): string {
  if (!fieldValue) return '';
  if (DATE_ONLY_PATTERN.test(fieldValue)) {
    return fieldValue;
  }
  if (fieldValue.includes('T')) {
    const parsed = new Date(fieldValue);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateString(parsed);
    }
  }
  return fieldValue.substring(0, 10);
}

function toComparableValue(field: kintoneAPI.RecordData[string] | undefined): string {
  if (!field || field.value === null || field.value === undefined) {
    return '';
  }
  switch (field.type) {
    case 'SINGLE_LINE_TEXT':
    case 'MULTI_LINE_TEXT':
    case 'RICH_TEXT':
    case 'NUMBER':
    case 'CALC':
    case 'CREATED_TIME':
    case 'DATE':
    case 'DATETIME':
    case 'DROP_DOWN':
    case 'LINK':
    case 'RECORD_NUMBER':
    case 'STATUS':
    case 'RADIO_BUTTON':
    case 'TIME':
    case 'UPDATED_TIME':
    case '__ID__':
    case '__REVISION__':
      return typeof field.value === 'string' ? field.value : '';
    case 'CATEGORY':
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
      return Array.isArray(field.value) ? field.value.join(', ') : '';
    case 'CREATOR':
    case 'MODIFIER':
      return typeof field.value === 'object' &&
        'name' in field.value &&
        typeof field.value.name === 'string'
        ? field.value.name
        : '';
    case 'GROUP_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'USER_SELECT':
    case 'STATUS_ASSIGNEE':
    case 'FILE':
      return Array.isArray(field.value)
        ? field.value
            .map((item) =>
              typeof item === 'object' && item !== null && 'name' in item
                ? String(item.name ?? '')
                : ''
            )
            .join(', ')
        : '';
    case 'SUBTABLE':
      return Array.isArray(field.value)
        ? field.value
            .map((row) =>
              Object.values(row.value)
                .map((cell) => toComparableValue(cell))
                .join(', ')
            )
            .join(', ')
        : '';
    default:
      return '';
  }
}

function parseTimeToMinutes(value: string): number | null {
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

function toComparableNumberPair(
  fieldValue: string,
  conditionValue: string,
  fieldType: string | undefined
): [number, number] | null {
  if (fieldValue.trim() === '' || conditionValue.trim() === '') {
    return null;
  }
  if (fieldType === 'TIME') {
    const lhs = parseTimeToMinutes(fieldValue);
    const rhs = parseTimeToMinutes(conditionValue);
    return lhs !== null && rhs !== null ? [lhs, rhs] : null;
  }
  const lhs = Number(fieldValue);
  const rhs = Number(conditionValue);
  if (!Number.isFinite(lhs) || !Number.isFinite(rhs)) {
    return null;
  }
  return [lhs, rhs];
}

function extractSelectFieldValues(value: unknown): string[] {
  const toCodeOrString = (item: unknown): string | null => {
    if (typeof item === 'string') {
      return item !== '' ? item : null;
    }
    if (
      typeof item === 'object' &&
      item !== null &&
      'code' in item &&
      typeof (item as { code: unknown }).code === 'string'
    ) {
      const code = (item as { code: string }).code;
      return code !== '' ? code : null;
    }
    return null;
  };

  if (Array.isArray(value)) {
    return value.map(toCodeOrString).filter((v): v is string => v !== null);
  }
  const single = toCodeOrString(value);
  return single !== null ? [single] : [];
}

// ─── 公開関数 ─────────────────────────────────────────────────────────────────

/**
 * `FieldConditionValue` から kintone REST API クエリ文字列のフラグメントを構築する。
 */
export function buildConditionQuery(condition: FieldConditionValue): string {
  const { fieldCode, conditionType } = condition;
  const isSubtable = !!condition.subtableCode;

  if (conditionType === 'always') return '';
  if (conditionType === 'empty') return `${fieldCode} is empty`;
  if (conditionType === 'full') return `${fieldCode} is not empty`;

  if (isGeneralValueCondition(condition)) {
    const { conditionValue } = condition;
    const escaped = escapeQueryValue(conditionValue);
    switch (conditionType) {
      case 'equal':
        return isSubtable ? `${fieldCode} in ("${escaped}")` : `${fieldCode} = "${escaped}"`;
      case 'notEqual':
        return isSubtable ? `${fieldCode} not in ("${escaped}")` : `${fieldCode} != "${escaped}"`;
      case 'greaterOrEqual':
        return `${fieldCode} >= ${conditionValue}`;
      case 'greater':
        return `${fieldCode} > ${conditionValue}`;
      case 'lessOrEqual':
        return `${fieldCode} <= ${conditionValue}`;
      case 'less':
        return `${fieldCode} < ${conditionValue}`;
      case 'includes':
        return `${fieldCode} like "${escaped}"`;
      case 'notIncludes':
        return `${fieldCode} not like "${escaped}"`;
    }
  }

  if (isDateValueCondition(condition)) {
    const dateValue = resolveDateQueryValue(condition);
    switch (conditionType) {
      case 'dateEqual':
        return isSubtable ? `${fieldCode} in (${dateValue})` : `${fieldCode} = ${dateValue}`;
      case 'dateNotEqual':
        return isSubtable ? `${fieldCode} not in (${dateValue})` : `${fieldCode} != ${dateValue}`;
      case 'dateBefore':
        return `${fieldCode} < ${dateValue}`;
      case 'dateBeforeOrEqual':
        return `${fieldCode} <= ${dateValue}`;
      case 'dateAfter':
        return `${fieldCode} > ${dateValue}`;
      case 'dateAfterOrEqual':
        return `${fieldCode} >= ${dateValue}`;
    }
  }

  if (isSelectValueCondition(condition)) {
    const values = condition.conditionValue
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => `"${escapeQueryValue(v)}"`)
      .join(', ');
    if (!values) return '';
    switch (conditionType) {
      case 'selectIncludes':
        return `${fieldCode} in (${values})`;
      case 'selectNotIncludes':
        return `${fieldCode} not in (${values})`;
    }
  }

  return '';
}

/**
 * kintone レコードに対して `FieldConditionValue` の条件を評価し、マッチするか返す。
 */
export function evaluateCondition(
  condition: FieldConditionValue,
  record: kintoneAPI.RecordData
): boolean {
  const { fieldCode, conditionType } = condition;

  if (conditionType === 'always') return true;

  if (condition.subtableCode) {
    return evaluateSubtableCondition(condition, record);
  }

  const field = record[fieldCode];
  const fieldValue = toComparableValue(field);

  if (conditionType === 'empty') return fieldValue === '';
  if (conditionType === 'full') return fieldValue !== '';

  if (isGeneralValueCondition(condition)) {
    const { conditionValue } = condition;
    switch (conditionType) {
      case 'equal': {
        if (field?.type === 'TIME') {
          const pair = toComparableNumberPair(fieldValue, conditionValue, field.type);
          if (pair !== null) {
            return pair[0] === pair[1];
          }
        }
        return fieldValue === conditionValue;
      }
      case 'notEqual': {
        if (field?.type === 'TIME') {
          const pair = toComparableNumberPair(fieldValue, conditionValue, field.type);
          if (pair !== null) {
            return pair[0] !== pair[1];
          }
        }
        return fieldValue !== conditionValue;
      }
      case 'greaterOrEqual': {
        const pair = toComparableNumberPair(fieldValue, conditionValue, field?.type);
        return pair !== null && pair[0] >= pair[1];
      }
      case 'greater': {
        const pair = toComparableNumberPair(fieldValue, conditionValue, field?.type);
        return pair !== null && pair[0] > pair[1];
      }
      case 'lessOrEqual': {
        const pair = toComparableNumberPair(fieldValue, conditionValue, field?.type);
        return pair !== null && pair[0] <= pair[1];
      }
      case 'less': {
        const pair = toComparableNumberPair(fieldValue, conditionValue, field?.type);
        return pair !== null && pair[0] < pair[1];
      }
      case 'includes':
        return fieldValue.includes(conditionValue);
      case 'notIncludes':
        return !fieldValue.includes(conditionValue);
    }
  }

  if (isDateValueCondition(condition)) {
    const datePart = extractDatePart(fieldValue);
    if (!datePart) return false;
    const comparisonRange = resolveComparisonDateRange(condition);
    if (!comparisonRange?.start || !comparisonRange.end) return false;
    return evaluateDateCondition(datePart, condition.conditionType, comparisonRange);
  }

  if (isSelectValueCondition(condition)) {
    if (!field) return conditionType === 'selectNotIncludes';
    const conditionValues = condition.conditionValue
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);
    if (conditionValues.length === 0) return false;
    const fieldValues = extractSelectFieldValues(field.value);
    if (conditionType === 'selectIncludes') {
      return conditionValues.some((cv) => fieldValues.includes(cv));
    }
    return conditionValues.every((cv) => !fieldValues.includes(cv));
  }

  return false;
}

function evaluateSubtableCondition(
  condition: FieldConditionValue,
  record: kintoneAPI.RecordData
): boolean {
  const { subtableCode, conditionType } = condition;
  const subtableField = subtableCode ? record[subtableCode] : undefined;

  if (subtableField?.type !== 'SUBTABLE') {
    return conditionType === 'empty';
  }

  const rows = (subtableField as kintoneAPI.field.Subtable).value;

  if (rows.length === 0) {
    return conditionType === 'empty';
  }

  const flatCondition = { ...condition, subtableCode: undefined } as FieldConditionValue;

  return rows.some((row) => {
    const pseudoRecord: kintoneAPI.RecordData = row.value as unknown as kintoneAPI.RecordData;
    return evaluateCondition(flatCondition, pseudoRecord);
  });
}
