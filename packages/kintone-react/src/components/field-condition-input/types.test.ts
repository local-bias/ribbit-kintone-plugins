import { describe, expect, it } from 'vitest';
import {
  changeConditionType,
  type FieldConditionValue,
  isDateValueCondition,
  isGeneralValueCondition,
  isNoValueCondition,
  isSelectValueCondition,
} from './types';

describe('field-condition-input types & changeConditionType', () => {
  it('各条件カテゴリの型ガードが排他的に判定する', () => {
    const noVal: FieldConditionValue = { fieldCode: 'f', conditionType: 'empty' };
    const general: FieldConditionValue = {
      fieldCode: 'f',
      conditionType: 'equal',
      conditionValue: 'abc',
    };
    const dateCond: FieldConditionValue = {
      fieldCode: 'f',
      conditionType: 'dateAfter',
      dateValueType: 'fixed',
      dateValue: '2026-06-01',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    };
    const selectCond: FieldConditionValue = {
      fieldCode: 'f',
      conditionType: 'selectIncludes',
      conditionValue: 'A\nB',
    };

    expect(isNoValueCondition(noVal)).toBe(true);
    expect(isGeneralValueCondition(general)).toBe(true);
    expect(isDateValueCondition(dateCond)).toBe(true);
    expect(isSelectValueCondition(selectCond)).toBe(true);
    expect(isDateValueCondition(general)).toBe(false);
  });

  it('カテゴリ変更時にデフォルト値を設定し、同一カテゴリ内では既存値と subtableCode を引き継ぐ', () => {
    const initial: FieldConditionValue = {
      fieldCode: 'amount',
      subtableCode: 'tbl',
      conditionType: 'equal',
      conditionValue: '500',
    };

    // 同一カテゴリ内変更 → 値保持
    const sameCategory = changeConditionType(initial, 'greaterOrEqual');
    expect(sameCategory).toEqual({
      fieldCode: 'amount',
      subtableCode: 'tbl',
      conditionType: 'greaterOrEqual',
      conditionValue: '500',
    });

    // 日付カテゴリへ変更 → デフォルト値生成
    const toDate = changeConditionType(initial, 'dateBefore');
    expect(toDate).toEqual({
      fieldCode: 'amount',
      subtableCode: 'tbl',
      conditionType: 'dateBefore',
      dateValueType: 'fixed',
      dateValue: '',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    });

    // 日付カテゴリ内の変更 → 日付設定をすべて保持
    const customDate: FieldConditionValue = {
      fieldCode: 'd',
      conditionType: 'dateEqual',
      dateValueType: 'relative',
      dateRelativeValue: '-3',
      dateRelativeUnit: 'month',
      dateValue: '2026-01-01',
      datePreset: 'lastMonth',
    };
    expect(changeConditionType(customDate, 'dateAfterOrEqual')).toEqual({
      ...customDate,
      conditionType: 'dateAfterOrEqual',
    });

    // 値不要カテゴリへ変更 → conditionValue を落とす
    expect(changeConditionType(initial, 'empty')).toEqual({
      fieldCode: 'amount',
      subtableCode: 'tbl',
      conditionType: 'empty',
    });
  });
});
