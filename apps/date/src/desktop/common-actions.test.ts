import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { getNewCondition } from '@/lib/plugin';
import {
  applyConditionToEvent,
  buildBulkUpdatePayload,
  buildRegisteredEvents,
  computeAdjustedFieldValue,
  getAdjustedDate,
  resolveTargetLocation,
  type SubtableRow,
  validateRecord,
} from './common-actions';

describe('date common-actions', () => {
  it('validateRecord は対象フィールド・基準フィールドの不在や型不正を検知する', () => {
    const base = {
      ...getNewCondition(),
      targetFieldCode: 'due',
      basisType: 'field' as const,
      basisFieldCode: 'start',
    };

    // 正常系（DATE）
    expect(
      validateRecord({
        condition: base,
        record: {
          due: { type: 'DATE', value: '' },
          start: { type: 'DATE', value: '2026-06-01' },
        },
      })
    ).toEqual({ valid: true });

    // 正常系（DATETIME / basisType: currentDate は基準フィールド不要）
    expect(
      validateRecord({
        condition: { ...base, basisType: 'currentDate', basisFieldCode: '' },
        record: {
          due: { type: 'DATETIME', value: '' },
        },
      })
    ).toEqual({ valid: true });

    // 対象フィールド不在
    expect(validateRecord({ condition: base, record: {} }).valid).toBe(false);

    // 対象フィールド型不正
    expect(
      validateRecord({
        condition: base,
        record: {
          due: { type: 'SINGLE_LINE_TEXT', value: '' },
          start: { type: 'DATE', value: '2026-06-01' },
        },
      }).valid
    ).toBe(false);

    // 基準フィールド不在
    expect(
      validateRecord({
        condition: base,
        record: { due: { type: 'DATE', value: '' } },
      }).valid
    ).toBe(false);

    // 基準フィールドの値が文字列でない場合（例: CHECK_BOX）
    expect(
      validateRecord({
        condition: base,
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

    const startOnlyCondition = {
      ...getNewCondition(),
      adjustments: [
        // 月初 → 2026-01-01
        {
          target: 'month' as const,
          type: 'start' as const,
          basisType: 'static' as const,
          basisFieldCode: '',
          staticValue: 0,
        },
      ],
    };
    expect(getAdjustedDate({ basisDate, record, condition: startOnlyCondition }).toISODate()).toBe(
      '2026-01-01'
    );

    const condition = {
      ...getNewCondition(),
      adjustments: [
        // 1ヶ月加算 → 2026-02-15
        {
          target: 'month' as const,
          type: 'add' as const,
          basisType: 'static' as const,
          basisFieldCode: '',
          staticValue: 1,
        },
        // 月末 → 2026-02-28
        {
          target: 'month' as const,
          type: 'end' as const,
          basisType: 'static' as const,
          basisFieldCode: '',
          staticValue: 0,
        },
        // フィールド値 (5日) 減算 → 2026-02-23
        {
          target: 'day' as const,
          type: 'subtract' as const,
          basisType: 'field' as const,
          basisFieldCode: 'offsetDays',
          staticValue: 0,
        },
        // 非数値フィールド → スキップされて 2026-02-23 のまま
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'invalidOffset',
          staticValue: 0,
        },
      ],
    };

    const adjusted = getAdjustedDate({ basisDate, record, condition });
    expect(adjusted.toISODate()).toBe('2026-02-23');
  });

  it('サブテーブル行の計算で同一行フィールドとトップレベルフィールドの両方を参照できる', () => {
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      basisType: 'field' as const,
      basisFieldCode: 'row_start',
      adjustments: [
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'row_offset',
          staticValue: 0,
        },
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'global_extra_days',
          staticValue: 0,
        },
      ],
    };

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

  it('buildRegisteredEvents はトップレベルとサブテーブルで適切なイベントを構築する', () => {
    const topLevelEvents = buildRegisteredEvents({
      ...getNewCondition(),
      targetFieldCode: 'due',
      targetSubtableCode: '',
      basisType: 'field',
      basisFieldCode: 'start',
      adjustments: [
        {
          target: 'day',
          type: 'add',
          basisType: 'field',
          basisFieldCode: 'days',
          staticValue: 0,
        },
      ],
    });
    expect(topLevelEvents).toContain('app.record.index.edit.show');
    expect(topLevelEvents).toContain('app.record.index.edit.change.start');
    expect(topLevelEvents).toContain('app.record.index.edit.change.days');

    const subtableEvents = buildRegisteredEvents({
      ...getNewCondition(),
      targetFieldCode: 'row_due',
      targetSubtableCode: 'items',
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
    });
    expect(subtableEvents).toContain('app.record.create.change.items');
    expect(subtableEvents).toContain('app.record.edit.change.items');
    expect(subtableEvents).toContain('app.record.create.change.row_start');
    expect(subtableEvents).toContain('app.record.edit.change.row_start');
    expect(subtableEvents.some((e) => e.includes('index.edit'))).toBe(false);
    // 重複排除されていること
    expect(new Set(subtableEvents).size).toBe(subtableEvents.length);

    // 対象フィールド未設定時は空
    expect(buildRegisteredEvents(getNewCondition())).toEqual([]);
  });

  it('applyConditionToEvent は show・行追加・行削除・行内フィールド変更・トップレベル変更を正しく処理する', () => {
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      isTargetFieldDisabled: true,
      basisType: 'field' as const,
      basisFieldCode: 'row_start',
      adjustments: [
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'global_days',
          staticValue: 0,
        },
      ],
    };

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
  });

  it('buildBulkUpdatePayload はサブテーブルの既存行を削除せず部分更新・全行スキップ除外を行う', () => {
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      basisType: 'field' as const,
      basisFieldCode: 'row_start',
      adjustments: [
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'static' as const,
          basisFieldCode: '',
          staticValue: 7,
        },
      ],
    };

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
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'items',
      targetFieldCode: 'row_due',
      basisType: 'currentDate' as const,
    };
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
