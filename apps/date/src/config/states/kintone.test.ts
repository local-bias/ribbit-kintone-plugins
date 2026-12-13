import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { sanitizeCalculationsForSubtableScope } from '@/config/components/model/form/form-target-field-code';
import { getNewCalculation, getNewCondition } from '@/lib/plugin';
import {
  buildFieldSubtableCodeMap,
  getConditionCandidateFields,
  getGroupedScopedCandidateFields,
  getGroupedTargetCandidateFields,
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

  it('getGroupedTargetCandidateFields / getGroupedScopedCandidateFields はサブテーブル名でグループ化する', () => {
    expect(getGroupedTargetCandidateFields(sampleFields)).toEqual([
      { code: 'top_date', label: '基準日', type: 'DATE', group: undefined },
      { code: 'a_start', label: '開始日', type: 'DATE', group: '明細A' },
      { code: 'a_due', label: '期限日', type: 'DATE', group: '明細A' },
      { code: 'b_due', label: '予定日時', type: 'DATETIME', group: 'table_b' },
    ]);

    const isNumber = (f: kintoneAPI.FieldProperty) => f.type === 'NUMBER';
    expect(getGroupedScopedCandidateFields(sampleFields, 'table_a', isNumber)).toEqual([
      { code: 'top_days', label: '標準日数', type: 'NUMBER', group: undefined },
      { code: 'a_days', label: '加算日数', type: 'NUMBER', group: '明細A' },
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

  it('getConditionCandidateFields は対象スコープに応じてトップレベルまたは同一サブテーブルを含める', () => {
    expect(getConditionCandidateFields(sampleFields, '').map((f) => f.code)).toEqual([
      'top_date',
      'top_days',
    ]);
    expect(getConditionCandidateFields(sampleFields, 'table_a').map((f) => f.code)).toEqual([
      'top_date',
      'top_days',
      'table_a',
    ]);
  });

  it('syncConditionsSubtableCode は最新フォーム定義に合わせて targetSubtableCode と matchConditions.subtableCode を同期する', () => {
    const conditions = [
      // トップレベルだった設定が table_a へ移動していたケース + matchCondition も移動
      {
        ...getNewCondition(),
        targetFieldCode: 'a_due',
        targetSubtableCode: '',
        calculations: [
          {
            ...getNewCalculation(),
            matchConditions: [
              { fieldCode: 'a_days', conditionType: 'equal' as const, conditionValue: '5' },
              {
                fieldCode: 'top_days',
                subtableCode: 'table_a',
                conditionType: 'equal' as const,
                conditionValue: '10',
              },
              {
                fieldCode: 'missing_cond_field',
                subtableCode: 'old_table',
                conditionType: 'equal' as const,
                conditionValue: 'x',
              },
            ],
          },
        ],
      },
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
    expect(synced[0]?.calculations[0]?.matchConditions.map((mc) => mc.subtableCode)).toEqual([
      'table_a',
      undefined,
      'old_table',
    ]);

    // 変更が不要な場合は同一参照を返す
    expect(syncConditionsSubtableCode(synced, sampleFields)).toBe(synced);
  });

  it('sanitizeCalculationsForSubtableScope はスコープ外の適用条件を always に置換せず除外し、基準・調整フィールドをクリアする', () => {
    const subtableMap = buildFieldSubtableCodeMap(sampleFields);
    const calc = {
      ...getNewCalculation(),
      basisType: 'field' as const,
      basisFieldCode: 'a_start',
      adjustments: [
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'a_days',
          staticValue: 0,
        },
        {
          target: 'day' as const,
          type: 'add' as const,
          basisType: 'field' as const,
          basisFieldCode: 'top_days',
          staticValue: 0,
        },
      ],
      matchConditionLogic: 'or' as const,
      matchConditions: [
        { fieldCode: 'top_days', conditionType: 'equal' as const, conditionValue: '10' },
        {
          fieldCode: 'a_days',
          subtableCode: 'table_a',
          conditionType: 'selectIncludes' as const,
          conditionValue: '5',
        },
      ],
    };

    // トップレベルへ変更した場合: table_a のフィールドのみクリア・除外し、トップレベル条件は維持する
    const sanitizedForTop = sanitizeCalculationsForSubtableScope([calc], subtableMap, '');
    expect(sanitizedForTop[0]?.basisFieldCode).toBe('');
    expect(sanitizedForTop[0]?.adjustments.map((a) => a.basisFieldCode)).toEqual(['', 'top_days']);
    expect(sanitizedForTop[0]?.matchConditions).toEqual([
      { fieldCode: 'top_days', conditionType: 'equal', conditionValue: '10' },
    ]);

    // 同一サブテーブル（table_a）のままの場合は変更なし（同一参照）
    const original = [calc];
    expect(sanitizeCalculationsForSubtableScope(original, subtableMap, 'table_a')).toBe(original);
  });
});
