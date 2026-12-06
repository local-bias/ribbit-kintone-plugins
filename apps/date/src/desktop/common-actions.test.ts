import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { getNewCalculation, getNewCondition } from '@/lib/plugin';
import type { DateCalculation, PluginCondition } from '@/schema/plugin-config';
import {
  applyConditionToEvent,
  buildBulkUpdatePayload,
  buildRegisteredEvents,
  computeAdjustedFieldValue,
  getAdjustedDate,
  isCalculationMatched,
  resolveMatchingCalculation,
  resolveTargetLocation,
  type SubtableRow,
  validateRecord,
} from './common-actions';

const createSingleCalcCondition = (
  overrides: Partial<Omit<PluginCondition, 'calculations'>> & {
    calculation?: Partial<DateCalculation>;
  } = {}
): PluginCondition => {
  const { calculation, ...rest } = overrides;
  return {
    ...getNewCondition(),
    ...rest,
    calculations: [{ ...getNewCalculation(), ...calculation }],
  };
};

describe('date common-actions', () => {
  it('validateRecord は対象フィールド・基準フィールドの不在や型不正を検知する', () => {
    const baseCalc: DateCalculation = {
      ...getNewCalculation(),
      basisType: 'field',
      basisFieldCode: 'start',
    };

    // 正常系（DATE）
    expect(
      validateRecord({
        targetFieldCode: 'due',
        calculation: baseCalc,
        record: {
          due: { type: 'DATE', value: '' },
          start: { type: 'DATE', value: '2026-06-01' },
        },
      })
    ).toEqual({ valid: true });

    // 正常系（DATETIME / basisType: currentDate は基準フィールド不要）
    expect(
      validateRecord({
        targetFieldCode: 'due',
        calculation: { ...baseCalc, basisType: 'currentDate', basisFieldCode: '' },
        record: {
          due: { type: 'DATETIME', value: '' },
        },
      })
    ).toEqual({ valid: true });

    // 対象フィールド不在
    expect(
      validateRecord({ targetFieldCode: 'due', calculation: baseCalc, record: {} }).valid
    ).toBe(false);

    // 対象フィールド型不正
    expect(
      validateRecord({
        targetFieldCode: 'due',
        calculation: baseCalc,
        record: {
          due: { type: 'SINGLE_LINE_TEXT', value: '' },
          start: { type: 'DATE', value: '2026-06-01' },
        },
      }).valid
    ).toBe(false);

    // 基準フィールド不在
    expect(
      validateRecord({
        targetFieldCode: 'due',
        calculation: baseCalc,
        record: { due: { type: 'DATE', value: '' } },
      }).valid
    ).toBe(false);

    // 基準フィールドの値が文字列でない場合（例: CHECK_BOX）
    expect(
      validateRecord({
        targetFieldCode: 'due',
        calculation: baseCalc,
        record: {
          due: { type: 'DATE', value: '' },
          start: { type: 'CHECK_BOX', value: ['2026-06-01'] },
        },
      }).valid
    ).toBe(false);
  });

  it('getAdjustedDate は加減算・月初/月末調整・フィールド値参照を行い、非数値はスキップする', () => {
    const basisDate = DateTime.fromISO('2026-01-15T10:30:00', { zone: 'Asia/Tokyo' });
    const record: kintoneAPI.RecordData = {
      offsetDays: { type: 'NUMBER', value: '5' },
      invalidOffset: { type: 'SINGLE_LINE_TEXT', value: 'abc' },
    };

    expect(
      getAdjustedDate({
        basisDate,
        record,
        adjustments: [
          {
            target: 'month',
            type: 'start',
            basisType: 'static',
            basisFieldCode: '',
            staticValue: 0,
          },
        ],
      }).toISODate()
    ).toBe('2026-01-01');

    const adjusted = getAdjustedDate({
      basisDate,
      record,
      adjustments: [
        // 1ヶ月加算 → 2026-02-15
        {
          target: 'month',
          type: 'add',
          basisType: 'static',
          basisFieldCode: '',
          staticValue: 1,
        },
        // 月末 → 2026-02-28
        {
          target: 'month',
          type: 'end',
          basisType: 'static',
          basisFieldCode: '',
          staticValue: 0,
        },
        // フィールド値 (5日) 減算 → 2026-02-23
        {
          target: 'day',
          type: 'subtract',
          basisType: 'field',
          basisFieldCode: 'offsetDays',
          staticValue: 0,
        },
        // 非数値フィールド → スキップされて 2026-02-23 のまま
        {
          target: 'day',
          type: 'add',
          basisType: 'field',
          basisFieldCode: 'invalidOffset',
          staticValue: 0,
        },
      ],
    });
    expect(adjusted.toISODate()).toBe('2026-02-23');
  });

  it('他フィールドの値に応じて複数計算を動的に切り替えられる（aaa→計算A / bbb→計算B / その他→フォールバック）', () => {
    const condition: PluginCondition = {
      ...getNewCondition(),
      targetFieldCode: 'due',
      calculations: [
        {
          ...getNewCalculation(),
          label: '計算A',
          matchConditions: [
            { fieldCode: 'field_a', conditionType: 'equal', conditionValue: 'aaa' },
          ],
          basisType: 'field',
          basisFieldCode: 'start',
          adjustments: [
            {
              target: 'day',
              type: 'add',
              basisType: 'static',
              basisFieldCode: '',
              staticValue: 7,
            },
          ],
        },
        {
          ...getNewCalculation(),
          label: '計算B',
          matchConditions: [
            { fieldCode: 'field_a', conditionType: 'equal', conditionValue: 'bbb' },
          ],
          basisType: 'field',
          basisFieldCode: 'start',
          adjustments: [
            {
              target: 'month',
              type: 'add',
              basisType: 'static',
              basisFieldCode: '',
              staticValue: 1,
            },
            {
              target: 'month',
              type: 'end',
              basisType: 'static',
              basisFieldCode: '',
              staticValue: 0,
            },
          ],
        },
        {
          ...getNewCalculation(),
          label: 'デフォルト',
          matchConditions: [],
          basisType: 'field',
          basisFieldCode: 'start',
          adjustments: [
            {
              target: 'day',
              type: 'add',
              basisType: 'static',
              basisFieldCode: '',
              staticValue: 30,
            },
          ],
        },
      ],
    };

    // field_a = "aaa" → 計算A（+7日）
    expect(
      computeAdjustedFieldValue({
        condition,
        record: {
          field_a: { type: 'SINGLE_LINE_TEXT', value: 'aaa' },
          start: { type: 'DATE', value: '2026-06-01' },
          due: { type: 'DATE', value: '' },
        },
      })
    ).toEqual({ ok: true, value: '2026-06-08' });

    // field_a = "bbb" → 計算B（+1ヶ月・月末）
    expect(
      computeAdjustedFieldValue({
        condition,
        record: {
          field_a: { type: 'SINGLE_LINE_TEXT', value: 'bbb' },
          start: { type: 'DATE', value: '2026-06-01' },
          due: { type: 'DATE', value: '' },
        },
      })
    ).toEqual({ ok: true, value: '2026-07-31' });

    // field_a = "ccc" → デフォルト（+30日）
    expect(
      computeAdjustedFieldValue({
        condition,
        record: {
          field_a: { type: 'SINGLE_LINE_TEXT', value: 'ccc' },
          start: { type: 'DATE', value: '2026-06-01' },
          due: { type: 'DATE', value: '' },
        },
      })
    ).toEqual({ ok: true, value: '2026-07-01' });
  });

  it('複数条件の AND / OR・先頭一致優先・未設定フィールド条件を正しく評価する', () => {
    const andCalc: DateCalculation = {
      ...getNewCalculation(),
      id: 'and-calc',
      matchConditionLogic: 'and',
      matchConditions: [
        { fieldCode: 'category', conditionType: 'equal', conditionValue: '法人' },
        { fieldCode: 'amount', conditionType: 'greaterOrEqual', conditionValue: '10000' },
      ],
    };
    const orCalc: DateCalculation = {
      ...getNewCalculation(),
      id: 'or-calc',
      matchConditionLogic: 'or',
      matchConditions: [
        { fieldCode: 'category', conditionType: 'equal', conditionValue: 'VIP' },
        { fieldCode: 'priority', conditionType: 'selectIncludes', conditionValue: '高\n緊急' },
      ],
    };
    const incompleteCalc: DateCalculation = {
      ...getNewCalculation(),
      id: 'incomplete-calc',
      matchConditionLogic: 'and',
      matchConditions: [{ fieldCode: '', conditionType: 'equal', conditionValue: 'aaa' }],
    };

    const record: kintoneAPI.RecordData = {
      category: { type: 'SINGLE_LINE_TEXT', value: '法人' },
      amount: { type: 'NUMBER', value: '20000' },
      priority: { type: 'DROP_DOWN', value: '緊急' },
    };

    expect(isCalculationMatched({ calculation: andCalc, record })).toBe(true);
    expect(isCalculationMatched({ calculation: orCalc, record })).toBe(true);
    // fieldCode 未選択かつ conditionType !== 'always' は false 扱い（誤一致させない）
    expect(isCalculationMatched({ calculation: incompleteCalc, record })).toBe(false);

    // 上から順に評価して最初に一致した計算を返す
    const condition: PluginCondition = {
      ...getNewCondition(),
      targetFieldCode: 'due',
      calculations: [incompleteCalc, andCalc, orCalc],
    };
    expect(resolveMatchingCalculation({ condition, record })?.id).toBe('and-calc');

    // AND の一部が不成立なら次の OR 計算にフォールスルーする
    const lowAmountRecord: kintoneAPI.RecordData = {
      ...record,
      amount: { type: 'NUMBER', value: '5000' },
    };
    expect(resolveMatchingCalculation({ condition, record: lowAmountRecord })?.id).toBe('or-calc');
  });

  it('いずれの計算にも一致しない場合の unmatchedBehavior (keep / clear) が画面イベントと一括更新の両方で機能する', () => {
    const baseCondition: PluginCondition = {
      ...getNewCondition(),
      targetFieldCode: 'due',
      calculations: [
        {
          ...getNewCalculation(),
          matchConditions: [
            { fieldCode: 'field_a', conditionType: 'equal', conditionValue: 'aaa' },
          ],
          basisType: 'field',
          basisFieldCode: 'start',
          adjustments: [
            { target: 'day', type: 'add', basisType: 'static', basisFieldCode: '', staticValue: 5 },
          ],
        },
      ],
    };

    // keep: 画面イベントでは既存値を維持し、一括更新ではスキップされる
    const keepRecord: kintoneAPI.RecordData = {
      $id: { type: '__ID__', value: '1' },
      field_a: { type: 'SINGLE_LINE_TEXT', value: 'zzz' },
      start: { type: 'DATE', value: '2026-06-01' },
      due: { type: 'DATE', value: '2026-01-01' },
    };
    applyConditionToEvent({
      record: keepRecord,
      eventType: 'app.record.edit.change.field_a',
      condition: { ...baseCondition, unmatchedBehavior: 'keep' },
    });
    expect(keepRecord.due?.value).toBe('2026-01-01');

    const keepBulk = buildBulkUpdatePayload({
      records: [keepRecord],
      condition: { ...baseCondition, unmatchedBehavior: 'keep' },
      isProd: true,
    });
    expect(keepBulk.recordsToUpdate).toEqual([]);
    expect(keepBulk.skipped).toHaveLength(1);

    // clear: 画面イベントでも一括更新でも対象フィールドを空にする
    const clearRecord: kintoneAPI.RecordData = {
      $id: { type: '__ID__', value: '2' },
      field_a: { type: 'SINGLE_LINE_TEXT', value: 'zzz' },
      start: { type: 'DATE', value: '2026-06-01' },
      due: { type: 'DATE', value: '2026-01-01' },
    };
    applyConditionToEvent({
      record: clearRecord,
      eventType: 'app.record.edit.change.field_a',
      condition: { ...baseCondition, unmatchedBehavior: 'clear' },
    });
    expect(clearRecord.due?.value).toBe('');

    const clearBulk = buildBulkUpdatePayload({
      records: [
        {
          $id: { type: '__ID__', value: '2' },
          field_a: { type: 'SINGLE_LINE_TEXT', value: 'zzz' },
          start: { type: 'DATE', value: '2026-06-01' },
          due: { type: 'DATE', value: '2026-01-01' },
        },
      ],
      condition: { ...baseCondition, unmatchedBehavior: 'clear' },
      isProd: true,
    });
    expect(clearBulk.recordsToUpdate).toEqual([{ id: '2', record: { due: { value: '' } } }]);
    expect(clearBulk.skipped).toEqual([]);
  });

  it('サブテーブル行ごとに同一行フィールドとトップレベルフィールドの条件で計算を切り替えられる', () => {
    const condition: PluginCondition = {
      ...getNewCondition(),
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      unmatchedBehavior: 'keep',
      calculations: [
        {
          ...getNewCalculation(),
          label: '特急かつaaa',
          matchConditionLogic: 'and',
          matchConditions: [
            { fieldCode: 'order_mode', conditionType: 'equal', conditionValue: '特急' },
            {
              fieldCode: 'row_type',
              subtableCode: 'items',
              conditionType: 'selectIncludes',
              conditionValue: 'aaa',
            },
          ],
          basisType: 'field',
          basisFieldCode: 'row_start',
          adjustments: [
            { target: 'day', type: 'add', basisType: 'static', basisFieldCode: '', staticValue: 1 },
          ],
        },
        {
          ...getNewCalculation(),
          label: 'bbb行',
          matchConditions: [
            {
              fieldCode: 'row_type',
              subtableCode: 'items',
              conditionType: 'selectIncludes',
              conditionValue: 'bbb',
            },
          ],
          basisType: 'field',
          basisFieldCode: 'row_start',
          adjustments: [
            {
              target: 'day',
              type: 'add',
              basisType: 'static',
              basisFieldCode: '',
              staticValue: 10,
            },
          ],
        },
      ],
    };

    const row1: SubtableRow = {
      id: '101',
      value: {
        row_type: { type: 'DROP_DOWN', value: 'aaa' },
        row_start: { type: 'DATE', value: '2026-06-01' },
        row_due: { type: 'DATE', value: '' },
      },
    };
    const row2: SubtableRow = {
      id: '102',
      value: {
        row_type: { type: 'DROP_DOWN', value: 'bbb' },
        row_start: { type: 'DATE', value: '2026-06-01' },
        row_due: { type: 'DATE', value: '' },
      },
    };
    const row3: SubtableRow = {
      id: '103',
      value: {
        row_type: { type: 'DROP_DOWN', value: 'ccc' },
        row_start: { type: 'DATE', value: '2026-06-01' },
        row_due: { type: 'DATE', value: '2026-01-01' },
      },
    };

    const record: kintoneAPI.RecordData = {
      $id: { type: '__ID__', value: '1' },
      order_mode: { type: 'SINGLE_LINE_TEXT', value: '特急' },
      items: {
        type: 'SUBTABLE',
        value: [
          row1 as kintoneAPI.field.Subtable['value'][number],
          row2 as kintoneAPI.field.Subtable['value'][number],
          row3 as kintoneAPI.field.Subtable['value'][number],
        ],
      },
    };

    // show: row1 は +1日、row2 は他行の 'aaa' に引きずられず +10日、row3 は不一致のため維持
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.show',
      condition,
    });
    expect(row1.value.row_due?.value).toBe('2026-06-02');
    expect(row2.value.row_due?.value).toBe('2026-06-11');
    expect(row3.value.row_due?.value).toBe('2026-01-01');

    // 一括更新: row1・row2 を部分更新し、不一致の row3 は id のみ保持して削除しない
    const bulk = buildBulkUpdatePayload({ records: [record], condition, isProd: true });
    expect(bulk.recordsToUpdate).toEqual([
      {
        id: '1',
        record: {
          items: {
            value: [
              { id: '101', value: { row_due: { value: '2026-06-02' } } },
              { id: '102', value: { row_due: { value: '2026-06-11' } } },
              { id: '103' },
            ],
          },
        },
      },
    ]);
  });

  it('サブテーブル行の計算で同一行フィールドとトップレベルフィールドの両方を参照できる', () => {
    const condition = createSingleCalcCondition({
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      calculation: {
        basisType: 'field',
        basisFieldCode: 'row_start',
        adjustments: [
          {
            target: 'day',
            type: 'add',
            basisType: 'field',
            basisFieldCode: 'row_offset',
            staticValue: 0,
          },
          {
            target: 'day',
            type: 'add',
            basisType: 'field',
            basisFieldCode: 'global_extra_days',
            staticValue: 0,
          },
        ],
      },
    });

    const row: SubtableRow = {
      id: '101',
      value: {
        row_start: { type: 'DATE', value: '2026-06-01' },
        row_offset: { type: 'NUMBER', value: '5' },
        row_due: { type: 'DATE', value: '' },
      },
    };
    const record: kintoneAPI.RecordData = {
      global_extra_days: { type: 'NUMBER', value: '2' },
      items: {
        type: 'SUBTABLE',
        value: [row as kintoneAPI.field.Subtable['value'][number]],
      },
    };

    expect(computeAdjustedFieldValue({ record, row, condition })).toEqual({
      ok: true,
      value: '2026-06-08',
    });

    // 基準日が空文字の場合は ok: false になり Invalid DateTime を返さない
    const emptyRow: SubtableRow = {
      id: '102',
      value: {
        row_start: { type: 'DATE', value: '' },
        row_offset: { type: 'NUMBER', value: '5' },
        row_due: { type: 'DATE', value: '' },
      },
    };
    expect(computeAdjustedFieldValue({ record, row: emptyRow, condition }).ok).toBe(false);
  });

  it('buildRegisteredEvents は複数計算の適用条件・基準・調整フィールドのイベントを重複なく構築する', () => {
    const topLevelEvents = buildRegisteredEvents({
      ...getNewCondition(),
      targetFieldCode: 'due',
      targetSubtableCode: '',
      calculations: [
        {
          ...getNewCalculation(),
          matchConditions: [
            { fieldCode: 'field_a', conditionType: 'equal', conditionValue: 'aaa' },
          ],
          basisType: 'field',
          basisFieldCode: 'start_a',
          adjustments: [
            {
              target: 'day',
              type: 'add',
              basisType: 'field',
              basisFieldCode: 'days_a',
              staticValue: 0,
            },
          ],
        },
        {
          ...getNewCalculation(),
          matchConditions: [
            { fieldCode: 'field_a', conditionType: 'equal', conditionValue: 'bbb' },
            {
              fieldCode: 'sub_flag',
              subtableCode: 'sub_tbl',
              conditionType: 'selectIncludes',
              conditionValue: 'ON',
            },
          ],
          basisType: 'field',
          basisFieldCode: 'start_b',
          adjustments: [],
        },
      ],
    });
    expect(topLevelEvents).toContain('app.record.index.edit.show');
    expect(topLevelEvents).toContain('app.record.index.edit.change.field_a');
    expect(topLevelEvents).toContain('app.record.index.edit.change.start_a');
    expect(topLevelEvents).toContain('app.record.index.edit.change.days_a');
    expect(topLevelEvents).toContain('app.record.index.edit.change.start_b');
    // サブテーブル参照条件は create/edit のみ登録し、index.edit.change には含めない
    expect(topLevelEvents).toContain('app.record.create.change.sub_tbl');
    expect(topLevelEvents).toContain('app.record.edit.change.sub_flag');
    expect(topLevelEvents).not.toContain('app.record.index.edit.change.sub_flag');
    expect(topLevelEvents).not.toContain('app.record.index.edit.change.sub_tbl');
    expect(new Set(topLevelEvents).size).toBe(topLevelEvents.length);

    const subtableEvents = buildRegisteredEvents(
      createSingleCalcCondition({
        targetFieldCode: 'row_due',
        targetSubtableCode: 'items',
        calculation: {
          matchConditions: [
            {
              fieldCode: 'row_type',
              subtableCode: 'items',
              conditionType: 'selectIncludes',
              conditionValue: 'aaa',
            },
          ],
          basisType: 'field',
          basisFieldCode: 'row_start',
          adjustments: [
            {
              target: 'day',
              type: 'add',
              basisType: 'field',
              basisFieldCode: 'row_start', // 重複指定
              staticValue: 0,
            },
          ],
        },
      })
    );
    expect(subtableEvents).toContain('app.record.create.change.items');
    expect(subtableEvents).toContain('app.record.edit.change.items');
    expect(subtableEvents).toContain('app.record.create.change.row_start');
    expect(subtableEvents).toContain('app.record.edit.change.row_start');
    expect(subtableEvents).toContain('app.record.create.change.row_type');
    expect(subtableEvents).toContain('app.record.edit.change.row_type');
    expect(subtableEvents.some((e) => e.includes('index.edit'))).toBe(false);
    expect(new Set(subtableEvents).size).toBe(subtableEvents.length);

    // 対象フィールド未設定時は空
    expect(buildRegisteredEvents(getNewCondition())).toEqual([]);
  });

  it('applyConditionToEvent は show・行追加・行削除・行内フィールド変更・トップレベル変更を正しく処理する', () => {
    const condition = createSingleCalcCondition({
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      isTargetFieldDisabled: true,
      calculation: {
        basisType: 'field',
        basisFieldCode: 'row_start',
        adjustments: [
          {
            target: 'day',
            type: 'add',
            basisType: 'field',
            basisFieldCode: 'global_days',
            staticValue: 0,
          },
        ],
      },
    });

    const row1 = {
      id: '1',
      value: {
        row_start: { type: 'DATE' as const, value: '2026-06-01' },
        row_due: { type: 'DATE' as const, value: '' },
      },
    };
    const row2 = {
      id: '2',
      value: {
        row_start: { type: 'DATE' as const, value: '' },
        row_due: { type: 'DATE' as const, value: '' },
      },
    };
    const record: kintoneAPI.RecordData = {
      global_days: { type: 'NUMBER', value: '3' },
      items: {
        type: 'SUBTABLE',
        value: [row1, row2],
      },
    };

    // 1. show: 全行に disabled=true を適用し、有効な行だけ計算する
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.show',
      condition,
    });
    expect(row1.value.row_due.value).toBe('2026-06-04');
    expect((row1.value.row_due as { disabled?: boolean }).disabled).toBe(true);
    expect(row2.value.row_due.value).toBe('');
    expect((row2.value.row_due as { disabled?: boolean }).disabled).toBe(true);

    // 2. サブテーブル内フィールド変更: 該当行のみ更新し、他行には影響しない
    row2.value.row_start.value = '2026-07-10';
    row1.value.row_due.value = 'manual-sentinel';
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.change.row_start',
      changes: {
        field: { type: 'DATE', value: '2026-07-10' },
        row: row2,
      },
      condition,
    });
    expect(row2.value.row_due.value).toBe('2026-07-13');
    expect(row1.value.row_due.value).toBe('manual-sentinel');

    // 3. サブテーブル行追加: 新規行に disabled=true と計算を適用し、既存行は触らない
    const row3 = {
      id: '',
      value: {
        row_start: { type: 'DATE' as const, value: '2026-08-01' },
        row_due: { type: 'DATE' as const, value: '' },
      },
    };
    (record.items as kintoneAPI.field.Subtable).value.push(row3);
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.change.items',
      changes: {
        field: { type: 'SUBTABLE', value: '' },
        row: row3,
      },
      condition,
    });
    expect(row3.value.row_due.value).toBe('2026-08-04');
    expect((row3.value.row_due as { disabled?: boolean }).disabled).toBe(true);
    expect(row1.value.row_due.value).toBe('manual-sentinel');

    // 4. サブテーブル行削除 (changes.row === null): 既存行を変更しない
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.change.items',
      changes: {
        field: { type: 'SUBTABLE', value: '' },
        row: null,
      },
      condition,
    });
    expect(row1.value.row_due.value).toBe('manual-sentinel');

    // 5. トップレベルフィールド変更 (changes.row === null): 全行を再計算する
    record.global_days = { type: 'NUMBER', value: '10' };
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.change.global_days',
      changes: {
        field: { type: 'NUMBER', value: '10' },
        row: null,
      },
      condition,
    });
    expect(row1.value.row_due.value).toBe('2026-06-11');
    expect(row2.value.row_due.value).toBe('2026-07-20');
    expect(row3.value.row_due.value).toBe('2026-08-11');

    // 6. 別サブテーブルのフィールド変更 (changes.row は別サブテーブルの行): 対象サブテーブルの全行を再計算する
    record.global_days = { type: 'NUMBER', value: '1' };
    applyConditionToEvent({
      record,
      eventType: 'app.record.edit.change.other_flag',
      changes: {
        field: { type: 'SINGLE_LINE_TEXT', value: 'ON' },
        row: { id: '999', value: { other_flag: { type: 'SINGLE_LINE_TEXT', value: 'ON' } } },
      },
      condition,
    });
    expect(row1.value.row_due.value).toBe('2026-06-02');
    expect(row2.value.row_due.value).toBe('2026-07-11');
    expect(row3.value.row_due.value).toBe('2026-08-02');
  });

  it('buildBulkUpdatePayload はサブテーブルの既存行を削除せず部分更新・全行スキップ除外を行う', () => {
    const condition = createSingleCalcCondition({
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      calculation: {
        basisType: 'field',
        basisFieldCode: 'row_start',
        adjustments: [
          {
            target: 'day',
            type: 'add',
            basisType: 'static',
            basisFieldCode: '',
            staticValue: 7,
          },
        ],
      },
    });

    const records: kintoneAPI.RecordData[] = [
      // レコード1: 1行目のみ有効、2行目は基準日未入力（既存行 id は維持しつつスキップ）
      {
        $id: { type: '__ID__', value: '1' },
        items: {
          type: 'SUBTABLE',
          value: [
            {
              id: '101',
              value: {
                row_start: { type: 'DATE', value: '2026-06-01' },
                row_due: { type: 'DATE', value: '' },
                memo: { type: 'SINGLE_LINE_TEXT', value: 'keep me' },
              },
            },
            {
              id: '102',
              value: {
                row_start: { type: 'DATE', value: '' },
                row_due: { type: 'DATE', value: '2026-01-01' },
                memo: { type: 'SINGLE_LINE_TEXT', value: 'do not delete row' },
              },
            },
          ],
        },
      },
      // レコード2: 全行が基準日未入力 → レコードごとスキップ
      {
        $id: { type: '__ID__', value: '2' },
        items: {
          type: 'SUBTABLE',
          value: [
            {
              id: '201',
              value: {
                row_start: { type: 'DATE', value: '' },
                row_due: { type: 'DATE', value: '' },
              },
            },
          ],
        },
      },
      // レコード3: サブテーブル0行 → レコードごとスキップ
      {
        $id: { type: '__ID__', value: '3' },
        items: {
          type: 'SUBTABLE',
          value: [],
        },
      },
    ];

    const { recordsToUpdate, skipped } = buildBulkUpdatePayload({
      records,
      condition,
      isProd: true,
    });

    expect(recordsToUpdate).toEqual([
      {
        id: '1',
        record: {
          items: {
            value: [{ id: '101', value: { row_due: { value: '2026-06-08' } } }, { id: '102' }],
          },
        },
      },
    ]);
    expect(skipped.map((s) => s.id)).toEqual(['2', '3']);
  });

  it('resolveTargetLocation は元サブテーブルが残っていてもフィールド移動先へフォールバックする', () => {
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'old_table',
      targetFieldCode: 'due',
    };

    // 1. トップレベルへ移動した場合
    const movedToTopRecord: kintoneAPI.RecordData = {
      old_table: {
        type: 'SUBTABLE',
        value: [{ id: '1', value: { other: { type: 'SINGLE_LINE_TEXT', value: 'x' } } }],
      },
      due: { type: 'DATE', value: '' },
    };
    expect(resolveTargetLocation({ record: movedToTopRecord, condition }).kind).toBe('top-level');

    // 2. 別サブテーブルへ移動した場合
    const movedToAnotherTableRecord: kintoneAPI.RecordData = {
      old_table: {
        type: 'SUBTABLE',
        value: [{ id: '1', value: { other: { type: 'SINGLE_LINE_TEXT', value: 'x' } } }],
      },
      new_table: {
        type: 'SUBTABLE',
        value: [{ id: '2', value: { due: { type: 'DATE', value: '' } } }],
      },
    };
    const movedResult = resolveTargetLocation({ record: movedToAnotherTableRecord, condition });
    expect(movedResult.kind).toBe('subtable');
    if (movedResult.kind === 'subtable') {
      expect(movedResult.subtableCode).toBe('new_table');
    }

    // 3. 元サブテーブルが空かつ他に見つからない場合は元サブテーブルを返す
    const emptyOldTableRecord: kintoneAPI.RecordData = {
      old_table: { type: 'SUBTABLE', value: [] },
    };
    const emptyResult = resolveTargetLocation({ record: emptyOldTableRecord, condition });
    expect(emptyResult.kind).toBe('subtable');
    if (emptyResult.kind === 'subtable') {
      expect(emptyResult.subtableCode).toBe('old_table');
    }
  });

  it('applyConditionToEvent は changes.row.value が null の場合も例外を送出しない', () => {
    const condition = createSingleCalcCondition({
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      calculation: {
        basisType: 'currentDate',
      },
    });
    const record: kintoneAPI.RecordData = {
      items: {
        type: 'SUBTABLE',
        value: [{ id: '1', value: { row_due: { type: 'DATE', value: '' } } }],
      },
    };

    expect(() =>
      applyConditionToEvent({
        record,
        eventType: 'app.record.edit.change.items',
        changes: {
          field: { type: 'SUBTABLE', value: '' },
          row: { id: '1', value: null },
        },
        condition,
      })
    ).not.toThrow();
  });
});
