import { describe, expect, it } from 'vitest';
import {
  getDynamicConditionDisplayLabelKey,
  getDynamicConditionLabelKey,
  getDynamicConditionTypesForField,
  getFallbackDynamicConditionType,
  isDateFieldType,
  isDynamicConditionTypeAllowedForField,
  isNumberFieldType,
} from './dynamic-condition';

describe('dynamic-condition helpers', () => {
  it('フィールド種別判定と利用可能な条件タイプ一覧を正しく返す', () => {
    expect(isDateFieldType('DATE')).toBe(true);
    expect(isDateFieldType('DATETIME')).toBe(true);
    expect(isDateFieldType('TIME')).toBe(true);
    expect(isDateFieldType('SINGLE_LINE_TEXT')).toBe(false);

    expect(isNumberFieldType('NUMBER')).toBe(true);
    expect(isNumberFieldType('CALC')).toBe(true);
    expect(isNumberFieldType('RECORD_NUMBER')).toBe(true);
    expect(isNumberFieldType('DATE')).toBe(false);

    expect(getDynamicConditionTypesForField({ type: 'DATE' })).toEqual([
      'equal',
      'notEqual',
      'dateBefore',
      'dateBeforeOrEqual',
      'dateAfter',
      'dateAfterOrEqual',
    ]);
    expect(getDynamicConditionTypesForField({ type: 'NUMBER' })).toEqual([
      'equal',
      'notEqual',
      'greater',
      'greaterOrEqual',
      'less',
      'lessOrEqual',
    ]);
    expect(getDynamicConditionTypesForField({ type: 'SINGLE_LINE_TEXT' })).toEqual([
      'equal',
      'notEqual',
      'include',
      'exclude',
    ]);
  });

  it('ラベルキー・フォールバック・許可チェックをフィールド型に応じて返す', () => {
    expect(getDynamicConditionLabelKey('equal', { type: 'DATE' })).toBe('condition.dateEqual');
    expect(getDynamicConditionLabelKey('notEqual', { type: 'DATE' })).toBe(
      'condition.dateNotEqual'
    );
    expect(getDynamicConditionLabelKey('equal', { type: 'SINGLE_LINE_TEXT' })).toBe(
      'condition.equal'
    );
    expect(getDynamicConditionLabelKey('include')).toBe('condition.includes');
    expect(getDynamicConditionLabelKey('exclude')).toBe('condition.notIncludes');

    expect(getFallbackDynamicConditionType({ type: 'NUMBER' })).toBe('equal');
    expect(isDynamicConditionTypeAllowedForField('greater', { type: 'NUMBER' })).toBe(true);
    expect(isDynamicConditionTypeAllowedForField('greater', { type: 'SINGLE_LINE_TEXT' })).toBe(
      false
    );
    expect(getDynamicConditionDisplayLabelKey('dateAfterOrEqual')).toBe(
      'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual'
    );
  });
});
