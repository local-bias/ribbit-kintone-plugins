import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getErrorMessage, parseKintoneFieldErrors, resolveFieldLabel } from './state';

const sampleFields: kintoneAPI.FieldProperty[] = [
  {
    type: 'DATE',
    code: 'due_date',
    label: '納期',
    noLabel: false,
    required: false,
    unique: false,
    defaultValue: '',
    defaultNowValue: false,
  },
  {
    type: 'SUBTABLE',
    code: 'items',
    label: '明細',
    noLabel: false,
    fields: {
      row_due: {
        type: 'DATE',
        code: 'row_due',
        label: '行納期',
        noLabel: false,
        required: false,
        unique: false,
        defaultValue: '',
        defaultNowValue: false,
      },
    },
  },
];

describe('bulk-update helpers', () => {
  it('resolveFieldLabel はトップレベル・サブテーブル内・未知フィールドのラベルを解決する', () => {
    expect(resolveFieldLabel(sampleFields, 'due_date', '')).toBe('納期');
    expect(resolveFieldLabel(sampleFields, 'row_due', 'items')).toBe('明細 / 行納期');
    expect(resolveFieldLabel(sampleFields, 'row_due', '')).toBe('明細 / 行納期');
    expect(resolveFieldLabel(sampleFields, 'unknown', '')).toBe('unknown');
  });

  it('parseKintoneFieldErrors はレコードおよびサブテーブルのフィールドエラーを重複排除して抽出する', () => {
    const apiError = {
      results: [
        {
          errors: {
            'records[0].due_date.value': { messages: ['必須です。'] },
            'records[1].due_date.value': { messages: ['必須です。'] },
            'records[2].items.value[0].value.row_due.value': { messages: ['日付が不正です。'] },
          },
        },
      ],
    };

    expect(parseKintoneFieldErrors(apiError)).toEqual([
      { fieldCode: 'due_date', message: '必須です。' },
      { fieldCode: 'items / row_due', message: '日付が不正です。' },
    ]);
  });

  it('getErrorMessage は Error / kintone API 形式 / 文字列からメッセージを取り出す', () => {
    expect(getErrorMessage(new Error('ネットワークエラー'))).toBe('ネットワークエラー');
    expect(getErrorMessage({ errors: { query: { messages: ['クエリが不正です'] } } })).toBe(
      'クエリが不正です'
    );
    expect(getErrorMessage('直接エラー')).toBe('直接エラー');
  });
});
