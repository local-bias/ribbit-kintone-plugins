import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { getNewCondition } from '@/lib/plugin';
import { getAdjustedDate, validateRecord } from './common-actions';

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
});
