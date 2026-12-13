import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildConditionQuery,
  changeConditionType,
  type DateValueCondition,
  evaluateCondition,
  type FieldConditionValue,
  isDateValueCondition,
  isGeneralValueCondition,
  isNoValueCondition,
  isSelectValueCondition,
} from './index';

const makeDateCondition = (
  overrides: Partial<DateValueCondition> & {
    fieldCode?: string;
    subtableCode?: string;
  }
): FieldConditionValue => ({
  fieldCode: overrides.fieldCode ?? 'dueDate',
  ...(overrides.subtableCode ? { subtableCode: overrides.subtableCode } : {}),
  conditionType: overrides.conditionType ?? 'dateEqual',
  dateValueType: overrides.dateValueType ?? 'fixed',
  dateValue: overrides.dateValue ?? '2026-06-15',
  dateRelativeValue: overrides.dateRelativeValue ?? '0',
  dateRelativeUnit: overrides.dateRelativeUnit ?? 'day',
  datePreset: overrides.datePreset ?? 'today',
});

describe('kintone-condition types & changeConditionType', () => {
  it('型ガードが各カテゴリを正しく識別する', () => {
    expect(isNoValueCondition({ fieldCode: 'a', conditionType: 'always' })).toBe(true);
    expect(
      isGeneralValueCondition({ fieldCode: 'a', conditionType: 'equal', conditionValue: '1' })
    ).toBe(true);
    expect(isDateValueCondition(makeDateCondition({}))).toBe(true);
    expect(
      isSelectValueCondition({
        fieldCode: 'a',
        conditionType: 'selectIncludes',
        conditionValue: 'x',
      })
    ).toBe(true);
  });

  it('changeConditionType は同一カテゴリでは値を保持し、別カテゴリではデフォルト初期化する', () => {
    const start: FieldConditionValue = {
      fieldCode: 'status',
      subtableCode: 'tbl',
      conditionType: 'equal',
      conditionValue: '進行中',
    };
    expect(changeConditionType(start, 'notEqual')).toEqual({
      fieldCode: 'status',
      subtableCode: 'tbl',
      conditionType: 'notEqual',
      conditionValue: '進行中',
    });

    const toDate = changeConditionType(start, 'dateAfter');
    expect(toDate).toEqual({
      fieldCode: 'status',
      subtableCode: 'tbl',
      conditionType: 'dateAfter',
      dateValueType: 'fixed',
      dateValue: '',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    });

    const modifiedDate: FieldConditionValue = {
      ...(toDate as { fieldCode: string; subtableCode?: string } & DateValueCondition),
      dateValueType: 'preset',
      datePreset: 'nextMonth',
    };
    expect(changeConditionType(modifiedDate, 'dateBefore')).toMatchObject({
      conditionType: 'dateBefore',
      dateValueType: 'preset',
      datePreset: 'nextMonth',
    });
  });
});

describe('buildConditionQuery', () => {
  it('値不要・汎用・日付・選択肢・サブテーブル条件のクエリを構築する', () => {
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'always' })).toBe('');
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'empty' })).toBe(
      'status is empty'
    );
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'full' })).toBe(
      'status is not empty'
    );
    expect(
      buildConditionQuery({
        fieldCode: 'title',
        conditionType: 'equal',
        conditionValue: 'say "hi" \\ all',
      })
    ).toBe('title = "say \\"hi\\" \\\\ all"');
    expect(
      buildConditionQuery({
        fieldCode: 'item',
        subtableCode: 'details',
        conditionType: 'equal',
        conditionValue: 'りんご',
      })
    ).toBe('item in ("りんご")');
    expect(
      buildConditionQuery(
        makeDateCondition({
          conditionType: 'dateBefore',
          dateValueType: 'relative',
          dateRelativeValue: '-7',
          dateRelativeUnit: 'day',
        })
      )
    ).toBe('dueDate < FROM_TODAY(-7, DAYS)');
    expect(
      buildConditionQuery({
        fieldCode: 'tags',
        conditionType: 'selectIncludes',
        conditionValue: ' A \n\n"B"\n',
      })
    ).toBe('tags in ("A", "\\"B\\"")');
  });
});

describe('evaluateCondition', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('汎用文字列・数値・TIME・空値条件を評価し、空文字を 0 として誤判定しない', () => {
    const record: kintoneAPI.RecordData = {
      title: { type: 'SINGLE_LINE_TEXT', value: '重要案件' },
      amount: { type: 'NUMBER', value: '1500' },
      emptyNum: { type: 'NUMBER', value: '' },
      startTime: { type: 'TIME', value: '09:05' },
    };

    expect(evaluateCondition({ fieldCode: 'title', conditionType: 'always' }, record)).toBe(true);
    expect(evaluateCondition({ fieldCode: 'emptyNum', conditionType: 'empty' }, record)).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'amount', conditionType: 'greaterOrEqual', conditionValue: '1500' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'emptyNum', conditionType: 'lessOrEqual', conditionValue: '0' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'equal', conditionValue: '9:05' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'greater', conditionValue: '08:30' },
        record
      )
    ).toBe(true);
  });

  it('日付条件 (fixed / relative 月末丸め含む / preset 週・月・年) を評価する', () => {
    vi.useFakeTimers();
    // 2026-01-31 (土曜日) で月末丸めと週範囲を確認
    vi.setSystemTime(new Date(2026, 0, 31, 12, 0, 0));

    const record: kintoneAPI.RecordData = {
      febEnd: { type: 'DATE', value: '2026-02-28' },
      monday: { type: 'DATE', value: '2026-01-26' },
      sunday: { type: 'DATE', value: '2026-02-01' },
      prevSunday: { type: 'DATE', value: '2026-01-25' },
      nextYear: { type: 'DATE', value: '2027-01-31' },
    };

    // 2026-01-31 + 1 month → 2026-02-28（3月にオーバーフローしない）
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'febEnd',
          dateValueType: 'relative',
          dateRelativeValue: '1',
          dateRelativeUnit: 'month',
        }),
        record
      )
    ).toBe(true);

    // 月曜始まりの週範囲 (2026-01-26 〜 2026-02-01)
    expect(
      evaluateCondition(
        makeDateCondition({ fieldCode: 'monday', dateValueType: 'preset', datePreset: 'thisWeek' }),
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        makeDateCondition({ fieldCode: 'sunday', dateValueType: 'preset', datePreset: 'thisWeek' }),
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'prevSunday',
          dateValueType: 'preset',
          datePreset: 'lastWeek',
        }),
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'nextYear',
          dateValueType: 'relative',
          dateRelativeValue: '1',
          dateRelativeUnit: 'year',
        }),
        record
      )
    ).toBe(true);
  });

  it('日曜日基準の thisWeek が月曜〜日曜の範囲として評価される', () => {
    vi.useFakeTimers();
    // 2026-06-21 (日曜日)
    vi.setSystemTime(new Date(2026, 5, 21, 12, 0, 0));

    const record: kintoneAPI.RecordData = {
      monday: { type: 'DATE', value: '2026-06-15' },
      sunday: { type: 'DATE', value: '2026-06-21' },
      nextMonday: { type: 'DATE', value: '2026-06-22' },
    };

    expect(
      evaluateCondition(
        makeDateCondition({ fieldCode: 'monday', dateValueType: 'preset', datePreset: 'thisWeek' }),
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        makeDateCondition({ fieldCode: 'sunday', dateValueType: 'preset', datePreset: 'thisWeek' }),
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'nextMonday',
          dateValueType: 'preset',
          datePreset: 'thisWeek',
        }),
        record
      )
    ).toBe(false);
  });

  it('選択系・エンティティ系・サブテーブル条件を評価する', () => {
    const record: kintoneAPI.RecordData = {
      tags: { type: 'CHECK_BOX', value: ['緊急', '重要'] },
      users: { type: 'USER_SELECT', value: [{ code: 'bob', name: 'Bob' }] },
      details: {
        type: 'SUBTABLE',
        value: [
          { id: '1', value: { item: { type: 'SINGLE_LINE_TEXT', value: 'みかん' } } },
          { id: '2', value: { item: { type: 'SINGLE_LINE_TEXT', value: 'りんご' } } },
        ],
      },
      emptyTable: { type: 'SUBTABLE', value: [] },
    };

    expect(
      evaluateCondition(
        { fieldCode: 'tags', conditionType: 'selectIncludes', conditionValue: '重要\n保留' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'users', conditionType: 'selectIncludes', conditionValue: 'bob' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        {
          fieldCode: 'item',
          subtableCode: 'details',
          conditionType: 'equal',
          conditionValue: 'りんご',
        },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'item', subtableCode: 'emptyTable', conditionType: 'empty' },
        record
      )
    ).toBe(true);
  });
});
