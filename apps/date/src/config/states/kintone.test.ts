import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getNewCondition } from '@/lib/plugin';
import {
  buildFieldSubtableCodeMap,
  getScopedCandidateFields,
  getTargetCandidateFields,
  syncConditionsSubtableCode,
} from './kintone';

const sampleFields: kintoneAPI.FieldProperty[] = [
  {
    type: 'DATE',
    code: 'top_date',
    label: '基準日',
    noLabel: false,
    required: false,
    unique: false,
    defaultValue: '',
    defaultNowValue: false,
  },
  {
    type: 'NUMBER',
    code: 'top_days',
    label: '標準日数',
    noLabel: false,
    required: false,
    unique: false,
    minValue: '',
    maxValue: '',
    digit: false,
    defaultValue: '',
    displayScale: '',
    unit: '',
    unitPosition: 'BEFORE',
  },
  {
    type: 'SUBTABLE',
    code: 'table_a',
    label: '明細A',
    noLabel: false,
    fields: {
      a_start: {
        type: 'DATE',
        code: 'a_start',
        label: '開始日',
        noLabel: false,
        required: false,
        unique: false,
        defaultValue: '',
        defaultNowValue: false,
      },
      a_due: {
        type: 'DATE',
        code: 'a_due',
        label: '期限日',
        noLabel: false,
        required: false,
        unique: false,
        defaultValue: '',
        defaultNowValue: false,
      },
      a_days: {
        type: 'NUMBER',
        code: 'a_days',
        label: '加算日数',
        noLabel: false,
        required: false,
        unique: false,
        minValue: '',
        maxValue: '',
        digit: false,
        defaultValue: '',
        displayScale: '',
        unit: '',
        unitPosition: 'BEFORE',
      },
    },
  },
  {
    type: 'SUBTABLE',
    code: 'table_b',
    label: '',
    noLabel: true,
    fields: {
      b_due: {
        type: 'DATETIME',
        code: 'b_due',
        label: '予定日時',
        noLabel: false,
        required: false,
        unique: false,
        defaultValue: '',
        defaultNowValue: false,
      },
    },
  },
];

describe('config kintone field selectors', () => {
  it('buildFieldSubtableCodeMap はサブテーブル内フィールドと親サブテーブルコードを対応付ける', () => {
    const map = buildFieldSubtableCodeMap(sampleFields);
    expect(map.get('a_start')).toBe('table_a');
    expect(map.get('a_due')).toBe('table_a');
    expect(map.get('b_due')).toBe('table_b');
    expect(map.has('top_date')).toBe(false);
  });

  it('getTargetCandidateFields はトップレベルと全サブテーブルの対象型フィールドを返す', () => {
    const candidates = getTargetCandidateFields(sampleFields);
    expect(candidates.map((f) => ({ code: f.code, label: f.label }))).toEqual([
      { code: 'top_date', label: '基準日' },
      { code: 'a_start', label: '[明細A] 開始日' },
      { code: 'a_due', label: '[明細A] 期限日' },
      { code: 'b_due', label: '[table_b] 予定日時' },
    ]);
  });

  it('getScopedCandidateFields は対象スコープに応じた参照可能フィールドのみ返す', () => {
    const isNumber = (f: kintoneAPI.FieldProperty) => f.type === 'NUMBER';
    const isDate = (f: kintoneAPI.FieldProperty) => f.type === 'DATE' || f.type === 'DATETIME';

    // トップレベル対象時: サブテーブル内フィールドを含めない
    expect(getScopedCandidateFields(sampleFields, '', isDate).map((f) => f.code)).toEqual([
      'top_date',
    ]);
    expect(getScopedCandidateFields(sampleFields, '', isNumber).map((f) => f.code)).toEqual([
      'top_days',
    ]);

    // table_a 対象時: トップレベル + table_a 内のみ（table_b は含めない）
    expect(getScopedCandidateFields(sampleFields, 'table_a', isDate).map((f) => f.code)).toEqual([
      'top_date',
      'a_start',
      'a_due',
    ]);
    expect(getScopedCandidateFields(sampleFields, 'table_a', isNumber).map((f) => f.code)).toEqual([
      'top_days',
      'a_days',
    ]);
  });

  it('syncConditionsSubtableCode は最新フォーム定義に合わせて targetSubtableCode を同期する', () => {
    const conditions = [
      // トップレベルだった設定が table_a へ移動していたケース
      { ...getNewCondition(), targetFieldCode: 'a_due', targetSubtableCode: '' },
      // サブテーブルだった設定がトップレベルへ移動していたケース
      { ...getNewCondition(), targetFieldCode: 'top_date', targetSubtableCode: 'table_a' },
      // table_a だった設定が table_b へ移動していたケース
      { ...getNewCondition(), targetFieldCode: 'b_due', targetSubtableCode: 'table_a' },
      // フォームに存在しないフィールドは既存の targetSubtableCode を維持
      {
        ...getNewCondition(),
        targetFieldCode: 'missing_field',
        targetSubtableCode: 'legacy_table',
      },
    ];

    const synced = syncConditionsSubtableCode(conditions, sampleFields);
    expect(synced.map((c) => c.targetSubtableCode)).toEqual([
      'table_a',
      '',
      'table_b',
      'legacy_table',
    ]);

    // 変更が不要な場合は同一参照を返す
    expect(syncConditionsSubtableCode(synced, sampleFields)).toBe(synced);
  });
});
