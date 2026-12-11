import assert from 'node:assert/strict';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { test } from 'vitest';
import { buildAppFieldOptions } from './kintone';

const textField = (code: string, label: string): kintoneAPI.property.SingleLineText => ({
  type: 'SINGLE_LINE_TEXT',
  code,
  label,
  noLabel: false,
  required: false,
  minLength: '',
  maxLength: '',
  expression: '',
  hideExpression: false,
  unique: false,
  defaultValue: '',
});

const numberField = (code: string, label: string): kintoneAPI.property.Number => ({
  type: 'NUMBER',
  code,
  label,
  noLabel: false,
  required: false,
  minValue: '',
  maxValue: '',
  digit: false,
  unique: false,
  defaultValue: '',
  displayScale: '',
  unit: '',
  unitPosition: 'BEFORE',
});

const subtable = (
  code: string,
  label: string,
  fields: Record<string, kintoneAPI.property.InSubtable>
): Extract<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }> => ({
  type: 'SUBTABLE',
  code,
  label,
  noLabel: false,
  fields,
});

test('buildAppFieldOptions: 通常フィールドを先頭に並べ、サブテーブル内フィールドをテーブル見出しでグルーピングする', () => {
  const properties: kintoneAPI.FieldProperties = {
    b_field: textField('b_field', '顧客名'),
    a_field: textField('a_field', '案件名'),
    items: subtable('items', '明細', {
      price: numberField('price', '金額'),
      item_name: textField('item_name', '品目'),
    }),
  };

  const options = buildAppFieldOptions(properties);

  assert.deepEqual(
    options.map((field) => ({ code: field.code, group: field.group })),
    [
      { code: 'a_field', group: undefined },
      { code: 'b_field', group: undefined },
      { code: 'price', group: 'テーブル: 明細' },
      { code: 'item_name', group: 'テーブル: 明細' },
    ]
  );
});

test('buildAppFieldOptions: ラベル未設定または同名サブテーブルでも一意なグループ見出しを付与する', () => {
  const properties: kintoneAPI.FieldProperties = {
    t2: subtable('t2', '明細', {
      qty: numberField('qty', '数量'),
    }),
    t1: subtable('t1', '明細', {
      amount: numberField('amount', '金額'),
    }),
    unnamed: subtable('unnamed_tbl', '   ', {
      note: textField('note', '備考'),
    }),
  };

  const options = buildAppFieldOptions(properties);

  assert.deepEqual(
    options.map((field) => ({ code: field.code, group: field.group })),
    [
      { code: 'note', group: 'テーブル: unnamed_tbl' },
      { code: 'amount', group: 'テーブル: 明細 (t1)' },
      { code: 'qty', group: 'テーブル: 明細 (t2)' },
    ]
  );
});

test('buildAppFieldOptions: 前方一致するサブテーブル名・空サブテーブル・ラベル未設定フィールドを正しく並べる', () => {
  const properties: kintoneAPI.FieldProperties = {
    z_unlabeled: textField('z_unlabeled', '   '),
    a_unlabeled: textField('a_unlabeled', ''),
    dup_2: textField('dup_2', '備考'),
    dup_1: textField('dup_1', '備考'),
    empty_tbl: subtable('empty_tbl', '空テーブル', {}),
    sub_a: subtable('a_tbl', '明細A', {
      f2: textField('f2', '項目A'),
    }),
    sub_base: subtable('z_tbl', '明細', {
      f1: textField('f1', '項目'),
    }),
  };

  const options = buildAppFieldOptions(properties);

  assert.deepEqual(
    options.map((field) => ({ code: field.code, group: field.group })),
    [
      { code: 'a_unlabeled', group: undefined },
      { code: 'z_unlabeled', group: undefined },
      { code: 'dup_1', group: undefined },
      { code: 'dup_2', group: undefined },
      { code: 'f1', group: 'テーブル: 明細' },
      { code: 'f2', group: 'テーブル: 明細A' },
    ]
  );
});

test('buildAppFieldOptions: 括弧付きラベルのサブテーブルが重複修飾後の見出しと衝突しても分離する', () => {
  const properties: kintoneAPI.FieldProperties = {
    t1: subtable('t1', '明細 (t2)', {
      f1: textField('f1', '項目1'),
    }),
    t2: subtable('t2', '明細', {
      f2: textField('f2', '項目2'),
    }),
    t3: subtable('t3', '明細', {
      f3: textField('f3', '項目3'),
    }),
  };

  const options = buildAppFieldOptions(properties);
  const groups = options.map((field) => field.group);

  assert.equal(new Set(groups).size, 3);
  assert.deepEqual(groups, [
    'テーブル: 明細 (t2) (t2)',
    'テーブル: 明細 (t3)',
    'テーブル: 明細 (t2) (t1)',
  ]);
});
