/**
 * `FieldConditionInput` 用の型定義および kintone フィールド条件の共通構造型。
 *
 * `@repo/utils/kintone-condition` の `FieldConditionValue` と完全に構造互換である。
 */

export type NoValueConditionType = 'always' | 'empty' | 'full';

export type GeneralValueConditionType =
  | 'equal'
  | 'notEqual'
  | 'greaterOrEqual'
  | 'greater'
  | 'lessOrEqual'
  | 'less'
  | 'includes'
  | 'notIncludes';

export type DateConditionType =
  | 'dateEqual'
  | 'dateNotEqual'
  | 'dateBefore'
  | 'dateBeforeOrEqual'
  | 'dateAfter'
  | 'dateAfterOrEqual';

export type SelectConditionType = 'selectIncludes' | 'selectNotIncludes';

export type ConditionType =
  | NoValueConditionType
  | GeneralValueConditionType
  | DateConditionType
  | SelectConditionType;

export type DateValueType = 'fixed' | 'relative' | 'preset';

export type DateRelativeUnit = 'day' | 'month' | 'year';

export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'tomorrow'
  | 'lastWeek'
  | 'thisWeek'
  | 'nextWeek'
  | 'lastMonth'
  | 'thisMonth'
  | 'nextMonth'
  | 'lastYear'
  | 'thisYear'
  | 'nextYear';

export type NoValueCondition = {
  conditionType: NoValueConditionType;
};

export type GeneralValueCondition = {
  conditionType: GeneralValueConditionType;
  conditionValue: string;
};

export type DateValueCondition = {
  conditionType: DateConditionType;
  dateValueType: DateValueType;
  dateValue: string;
  dateRelativeValue: string;
  dateRelativeUnit: DateRelativeUnit;
  datePreset: DatePreset;
};

export type SelectValueCondition = {
  conditionType: SelectConditionType;
  conditionValue: string;
};

export type FieldCondition =
  | NoValueCondition
  | GeneralValueCondition
  | DateValueCondition
  | SelectValueCondition;

type FieldIdentifier = {
  fieldCode: string;
  subtableCode?: string;
};

export type FieldConditionValue =
  | (FieldIdentifier & NoValueCondition)
  | (FieldIdentifier & GeneralValueCondition)
  | (FieldIdentifier & DateValueCondition)
  | (FieldIdentifier & SelectValueCondition);

/**
 * `kintoneAPI.FieldProperty` と構造互換の最小フィールド型。
 * `SUBTABLE` の `fields` および選択系フィールドの `options` をそのまま受け取れる。
 */
export interface KintoneConditionFieldLike {
  code: string;
  type: string;
  label?: string;
  options?: Record<string, { label: string; index: string }>;
  fields?: Record<string, KintoneConditionFieldLike>;
}

/** ユーザー・組織・グループ選択肢として渡すエンティティ情報 */
export interface KintoneEntityOption {
  code: string;
  name: string;
}

const NO_VALUE_TYPES: ReadonlySet<ConditionType> = new Set<NoValueConditionType>([
  'always',
  'empty',
  'full',
]);

const GENERAL_VALUE_TYPES: ReadonlySet<ConditionType> = new Set<GeneralValueConditionType>([
  'equal',
  'notEqual',
  'greaterOrEqual',
  'greater',
  'lessOrEqual',
  'less',
  'includes',
  'notIncludes',
]);

const DATE_CONDITION_TYPES: ReadonlySet<ConditionType> = new Set<DateConditionType>([
  'dateEqual',
  'dateNotEqual',
  'dateBefore',
  'dateBeforeOrEqual',
  'dateAfter',
  'dateAfterOrEqual',
]);

const SELECT_CONDITION_TYPES: ReadonlySet<ConditionType> = new Set<SelectConditionType>([
  'selectIncludes',
  'selectNotIncludes',
]);

export function isNoValueCondition(v: FieldConditionValue | FieldCondition): v is NoValueCondition {
  return NO_VALUE_TYPES.has(v.conditionType);
}

export function isGeneralValueCondition(
  v: FieldConditionValue | FieldCondition
): v is GeneralValueCondition {
  return GENERAL_VALUE_TYPES.has(v.conditionType);
}

export function isDateValueCondition(
  v: FieldConditionValue | FieldCondition
): v is DateValueCondition {
  return DATE_CONDITION_TYPES.has(v.conditionType);
}

export function isSelectValueCondition(
  v: FieldConditionValue | FieldCondition
): v is SelectValueCondition {
  return SELECT_CONDITION_TYPES.has(v.conditionType);
}

export function changeConditionType(
  current: FieldConditionValue,
  newType: ConditionType
): FieldConditionValue {
  const { fieldCode, subtableCode } = current;

  if (NO_VALUE_TYPES.has(newType)) {
    return { fieldCode, subtableCode, conditionType: newType as NoValueConditionType };
  }

  if (GENERAL_VALUE_TYPES.has(newType)) {
    return {
      fieldCode,
      subtableCode,
      conditionType: newType as GeneralValueConditionType,
      conditionValue: 'conditionValue' in current ? current.conditionValue : '',
    };
  }

  if (DATE_CONDITION_TYPES.has(newType)) {
    if (isDateValueCondition(current)) {
      return {
        fieldCode,
        subtableCode,
        conditionType: newType as DateConditionType,
        dateValueType: current.dateValueType,
        dateValue: current.dateValue,
        dateRelativeValue: current.dateRelativeValue,
        dateRelativeUnit: current.dateRelativeUnit,
        datePreset: current.datePreset,
      };
    }
    return {
      fieldCode,
      subtableCode,
      conditionType: newType as DateConditionType,
      dateValueType: 'fixed',
      dateValue: '',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    };
  }

  return {
    fieldCode,
    subtableCode,
    conditionType: newType as SelectConditionType,
    conditionValue: 'conditionValue' in current ? current.conditionValue : '',
  };
}
