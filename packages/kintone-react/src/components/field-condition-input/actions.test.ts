import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildConditionQuery, evaluateCondition } from './actions';
import type { DateValueCondition, FieldConditionValue } from './types';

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

describe('buildConditionQuery', () => {
  it('値不要条件 (always / empty / full) のクエリを構築する', () => {
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'always' })).toBe('');
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'empty' })).toBe(
      'status is empty'
    );
    expect(buildConditionQuery({ fieldCode: 'status', conditionType: 'full' })).toBe(
      'status is not empty'
    );
  });

  it('汎用条件のクエリを構築し、文字列のクォート・バックスラッシュをエスケープする', () => {
    expect(
      buildConditionQuery({
        fieldCode: 'title',
        conditionType: 'equal',
        conditionValue: 'say "hi" \\ all',
      })
    ).toBe('title = "say \\"hi\\" \\\\ all"');
    expect(
      buildConditionQuery({
        fieldCode: 'title',
        conditionType: 'notEqual',
        conditionValue: 'draft',
      })
    ).toBe('title != "draft"');
    expect(
      buildConditionQuery({
        fieldCode: 'amount',
        conditionType: 'greaterOrEqual',
        conditionValue: '1000',
      })
    ).toBe('amount >= 1000');
    expect(
      buildConditionQuery({ fieldCode: 'amount', conditionType: 'less', conditionValue: '500' })
    ).toBe('amount < 500');
    expect(
      buildConditionQuery({
        fieldCode: 'memo',
        conditionType: 'includes',
        conditionValue: '重要',
      })
    ).toBe('memo like "重要"');
    expect(
      buildConditionQuery({
        fieldCode: 'memo',
        conditionType: 'notIncludes',
        conditionValue: '除外',
      })
    ).toBe('memo not like "除外"');
  });

  it('サブテーブル内フィールドの equal / notEqual / dateEqual / dateNotEqual は in / not in を使う', () => {
    expect(
      buildConditionQuery({
        fieldCode: 'item',
        subtableCode: 'details',
        conditionType: 'equal',
        conditionValue: 'りんご',
      })
    ).toBe('item in ("りんご")');
    expect(
      buildConditionQuery({
        fieldCode: 'item',
        subtableCode: 'details',
        conditionType: 'notEqual',
        conditionValue: 'りんご',
      })
    ).toBe('item not in ("りんご")');
    expect(
      buildConditionQuery(
        makeDateCondition({
          fieldCode: 'rowDate',
          subtableCode: 'details',
          conditionType: 'dateEqual',
          dateValue: '2026-06-15',
        })
      )
    ).toBe('rowDate in ("2026-06-15")');
    expect(
      buildConditionQuery(
        makeDateCondition({
          fieldCode: 'rowDate',
          subtableCode: 'details',
          conditionType: 'dateNotEqual',
          dateValueType: 'preset',
          datePreset: 'today',
        })
      )
    ).toBe('rowDate not in (TODAY())');
  });

  it('日付条件 (fixed / relative / preset) のクエリを構築する', () => {
    expect(
      buildConditionQuery(
        makeDateCondition({
          conditionType: 'dateAfterOrEqual',
          dateValueType: 'fixed',
          dateValue: '2026-06-01',
        })
      )
    ).toBe('dueDate >= "2026-06-01"');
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
      buildConditionQuery(
        makeDateCondition({
          conditionType: 'dateAfter',
          dateValueType: 'relative',
          dateRelativeValue: '',
          dateRelativeUnit: 'month',
        })
      )
    ).toBe('dueDate > FROM_TODAY(0, MONTHS)');
    expect(
      buildConditionQuery(
        makeDateCondition({
          conditionType: 'dateBeforeOrEqual',
          dateValueType: 'preset',
          datePreset: 'thisWeek',
        })
      )
    ).toBe('dueDate <= THIS_WEEK()');
  });

  it('選択条件のクエリを構築し、空行を無視して全空時は空文字を返す', () => {
    expect(
      buildConditionQuery({
        fieldCode: 'tags',
        conditionType: 'selectIncludes',
        conditionValue: ' A \n\n"B"\n',
      })
    ).toBe('tags in ("A", "\\"B\\"")');
    expect(
      buildConditionQuery({
        fieldCode: 'tags',
        conditionType: 'selectNotIncludes',
        conditionValue: '完了',
      })
    ).toBe('tags not in ("完了")');
    expect(
      buildConditionQuery({
        fieldCode: 'tags',
        conditionType: 'selectIncludes',
        conditionValue: '  \n  ',
      })
    ).toBe('');
  });
});

describe('evaluateCondition', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('汎用文字列・数値・空値条件を評価し、空文字を 0 として誤判定しない', () => {
    const record: kintoneAPI.RecordData = {
      title: { type: 'SINGLE_LINE_TEXT', value: '重要案件' },
      amount: { type: 'NUMBER', value: '1500' },
      emptyNum: { type: 'NUMBER', value: '' },
    };

    expect(evaluateCondition({ fieldCode: 'title', conditionType: 'always' }, record)).toBe(true);
    expect(evaluateCondition({ fieldCode: 'emptyNum', conditionType: 'empty' }, record)).toBe(true);
    expect(evaluateCondition({ fieldCode: 'title', conditionType: 'full' }, record)).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'title', conditionType: 'includes', conditionValue: '重要' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'amount', conditionType: 'greaterOrEqual', conditionValue: '1500' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'amount', conditionType: 'greater', conditionValue: '1500' },
        record
      )
    ).toBe(false);
    // 空の数値フィールドは Number('') === 0 と誤認しない
    expect(
      evaluateCondition(
        { fieldCode: 'emptyNum', conditionType: 'lessOrEqual', conditionValue: '0' },
        record
      )
    ).toBe(false);
  });

  it('TIME フィールドは分単位で正規化して一致・大小比較する', () => {
    const record: kintoneAPI.RecordData = {
      startTime: { type: 'TIME', value: '09:05' },
    };

    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'equal', conditionValue: '9:05' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'less', conditionValue: '10:00' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'greater', conditionValue: '08:30' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'startTime', conditionType: 'greater', conditionValue: '25:99' },
        record
      )
    ).toBe(false);
  });

  it('日付条件 (fixed / relative / preset 週・月・年) を評価する', () => {
    // 2026-06-17 (水曜日) を基準日に固定
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 17, 12, 0, 0));

    const record: kintoneAPI.RecordData = {
      monday: { type: 'DATE', value: '2026-06-15' },
      sunday: { type: 'DATE', value: '2026-06-21' },
      prevSunday: { type: 'DATE', value: '2026-06-14' },
      nextMonth: { type: 'DATE', value: '2026-07-17' },
      jstBoundaryDateTime: { type: 'DATETIME', value: '2026-06-16T15:00:00Z' },
      emptyDate: { type: 'DATE', value: '' },
    };

    // UTC 2026-06-16T15:00:00Z は JST (Asia/Tokyo) では 2026-06-17T00:00:00 として today に一致する
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'jstBoundaryDateTime',
          dateValueType: 'preset',
          datePreset: 'today',
        }),
        record
      )
    ).toBe(true);

    // thisWeek は月曜 (2026-06-15) 〜 日曜 (2026-06-21)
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
          datePreset: 'thisWeek',
        }),
        record
      )
    ).toBe(false);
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

    // 相対日付 (+1 month)
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'nextMonth',
          dateValueType: 'relative',
          dateRelativeValue: '1',
          dateRelativeUnit: 'month',
        }),
        record
      )
    ).toBe(true);

    // 空の日付フィールドは false
    expect(
      evaluateCondition(
        makeDateCondition({
          fieldCode: 'emptyDate',
          conditionType: 'dateBefore',
          dateValue: '2099-01-01',
        }),
        record
      )
    ).toBe(false);
  });

  it('選択系およびユーザー/エンティティ系 ({ code, name }) フィールドを評価する', () => {
    const record: kintoneAPI.RecordData = {
      tags: { type: 'CHECK_BOX', value: ['緊急', '重要'] },
      users: {
        type: 'USER_SELECT',
        value: [
          { code: 'alice', name: 'Alice' },
          { code: 'bob', name: 'Bob' },
        ],
      },
      creator: { type: 'CREATOR', value: { code: 'admin', name: 'Admin' } },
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
        { fieldCode: 'users', conditionType: 'selectNotIncludes', conditionValue: 'charlie' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'creator', conditionType: 'selectIncludes', conditionValue: 'admin' },
        record
      )
    ).toBe(true);
    // フィールド不在時: selectNotIncludes は true、selectIncludes は false
    expect(
      evaluateCondition(
        { fieldCode: 'missing', conditionType: 'selectNotIncludes', conditionValue: 'x' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'missing', conditionType: 'selectIncludes', conditionValue: 'x' },
        record
      )
    ).toBe(false);
  });

  it('サブテーブル内フィールドはいずれかの行が一致すれば true、空配列時は empty のみ true', () => {
    const recordWithRows: kintoneAPI.RecordData = {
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
        {
          fieldCode: 'item',
          subtableCode: 'details',
          conditionType: 'equal',
          conditionValue: 'りんご',
        },
        recordWithRows
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        {
          fieldCode: 'item',
          subtableCode: 'details',
          conditionType: 'equal',
          conditionValue: 'ぶどう',
        },
        recordWithRows
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: 'item', subtableCode: 'emptyTable', conditionType: 'empty' },
        recordWithRows
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'item', subtableCode: 'emptyTable', conditionType: 'full' },
        recordWithRows
      )
    ).toBe(false);
  });
});
