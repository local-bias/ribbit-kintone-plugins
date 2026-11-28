import type { PluginCondition } from '@/schema/plugin-config';

export type DynamicCondition = PluginCondition['dynamicConditions'][number];
export type DynamicConditionType = DynamicCondition['type'];
export type DynamicConditionLabelKey =
  | 'condition.equal'
  | 'condition.notEqual'
  | 'condition.greater'
  | 'condition.greaterOrEqual'
  | 'condition.less'
  | 'condition.lessOrEqual'
  | 'condition.includes'
  | 'condition.notIncludes'
  | 'condition.dateEqual'
  | 'condition.dateNotEqual'
  | 'condition.dateBefore'
  | 'condition.dateBeforeOrEqual'
  | 'condition.dateAfter'
  | 'condition.dateAfterOrEqual';
export type DynamicConditionDisplayLabelKey =
  | 'desktop.lookupDialog.dynamicCondition.label.equal'
  | 'desktop.lookupDialog.dynamicCondition.label.notEqual'
  | 'desktop.lookupDialog.dynamicCondition.label.include'
  | 'desktop.lookupDialog.dynamicCondition.label.exclude'
  | 'desktop.lookupDialog.dynamicCondition.label.greater'
  | 'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual'
  | 'desktop.lookupDialog.dynamicCondition.label.less'
  | 'desktop.lookupDialog.dynamicCondition.label.lessOrEqual'
  | 'desktop.lookupDialog.dynamicCondition.label.dateBefore'
  | 'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual'
  | 'desktop.lookupDialog.dynamicCondition.label.dateAfter'
  | 'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual';

type FieldLike = { type: string };

const dateFieldTypes = ['DATE', 'DATETIME', 'TIME', 'CREATED_TIME', 'UPDATED_TIME'] as const;
const numberFieldTypes = ['NUMBER', 'CALC', 'RECORD_NUMBER'] as const;

const defaultConditionTypes = ['equal', 'notEqual', 'include', 'exclude'] as const;
const dateConditionTypes = [
  'equal',
  'notEqual',
  'dateBefore',
  'dateBeforeOrEqual',
  'dateAfter',
  'dateAfterOrEqual',
] as const;
const numberConditionTypes = [
  'equal',
  'notEqual',
  'greater',
  'greaterOrEqual',
  'less',
  'lessOrEqual',
] as const;

export const isDateFieldType = (type: unknown) =>
  typeof type === 'string' && dateFieldTypes.includes(type as (typeof dateFieldTypes)[number]);

export const isNumberFieldType = (type: unknown) =>
  typeof type === 'string' && numberFieldTypes.includes(type as (typeof numberFieldTypes)[number]);

export const getDynamicConditionTypesForField = (
  field?: FieldLike | null
): DynamicConditionType[] => {
  if (isDateFieldType(field?.type)) {
    return [...dateConditionTypes];
  }
  if (isNumberFieldType(field?.type)) {
    return [...numberConditionTypes];
  }
  return [...defaultConditionTypes];
};

export const getDynamicConditionLabelKey = (
  type: DynamicConditionType,
  field?: FieldLike | null
): DynamicConditionLabelKey => {
  const dateField = isDateFieldType(field?.type);

  switch (type) {
    case 'equal':
      return dateField ? 'condition.dateEqual' : 'condition.equal';
    case 'notEqual':
      return dateField ? 'condition.dateNotEqual' : 'condition.notEqual';
    case 'include':
      return 'condition.includes';
    case 'exclude':
      return 'condition.notIncludes';
    case 'greater':
      return 'condition.greater';
    case 'greaterOrEqual':
      return 'condition.greaterOrEqual';
    case 'less':
      return 'condition.less';
    case 'lessOrEqual':
      return 'condition.lessOrEqual';
    case 'dateBefore':
      return 'condition.dateBefore';
    case 'dateBeforeOrEqual':
      return 'condition.dateBeforeOrEqual';
    case 'dateAfter':
      return 'condition.dateAfter';
    case 'dateAfterOrEqual':
      return 'condition.dateAfterOrEqual';
  }
};

export const getFallbackDynamicConditionType = (field?: FieldLike | null): DynamicConditionType =>
  getDynamicConditionTypesForField(field)[0] ?? 'equal';

export const isDynamicConditionTypeAllowedForField = (
  type: DynamicConditionType,
  field?: FieldLike | null
) => getDynamicConditionTypesForField(field).includes(type);

export const getDynamicConditionDisplayLabelKey = (
  type: DynamicConditionType
): DynamicConditionDisplayLabelKey => {
  switch (type) {
    case 'equal':
      return 'desktop.lookupDialog.dynamicCondition.label.equal';
    case 'notEqual':
      return 'desktop.lookupDialog.dynamicCondition.label.notEqual';
    case 'include':
      return 'desktop.lookupDialog.dynamicCondition.label.include';
    case 'exclude':
      return 'desktop.lookupDialog.dynamicCondition.label.exclude';
    case 'greater':
      return 'desktop.lookupDialog.dynamicCondition.label.greater';
    case 'greaterOrEqual':
      return 'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual';
    case 'less':
      return 'desktop.lookupDialog.dynamicCondition.label.less';
    case 'lessOrEqual':
      return 'desktop.lookupDialog.dynamicCondition.label.lessOrEqual';
    case 'dateBefore':
      return 'desktop.lookupDialog.dynamicCondition.label.dateBefore';
    case 'dateBeforeOrEqual':
      return 'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual';
    case 'dateAfter':
      return 'desktop.lookupDialog.dynamicCondition.label.dateAfter';
    case 'dateAfterOrEqual':
      return 'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual';
  }
};
