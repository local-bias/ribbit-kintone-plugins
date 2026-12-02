import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { evaluateCondition } from '@repo/kintone-react/condition';
import { describe, expect, test } from 'vitest';
import type { FieldConditionValue } from '@/schema/plugin-config';

const formatLocalDate = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const localMorningIso = new Date(2026, 8, 8, 1, 30, 0).toISOString();

const record = {
  文字列: { type: 'SINGLE_LINE_TEXT', value: 'かきくけこ' },
  空文字: { type: 'SINGLE_LINE_TEXT', value: '' },
  数値: { type: 'NUMBER', value: '100' },
  空数値: { type: 'NUMBER', value: '' },
  時刻: { type: 'TIME', value: '09:30' },
  空時刻: { type: 'TIME', value: '' },
  日付: { type: 'DATE', value: '2026-09-07' },
  日時: { type: 'DATETIME', value: localMorningIso },
  チェックボックス: { type: 'CHECK_BOX', value: ['A', 'B'] },
  ドロップダウン: { type: 'DROP_DOWN', value: 'A' },
  ユーザー選択: {
    type: 'USER_SELECT',
    value: [
      { code: 'taro', name: '田中 太郎' },
      { code: 'hanako', name: '佐藤 花子' },
    ],
  },
  組織選択: {
    type: 'ORGANIZATION_SELECT',
    value: [{ code: 'tokyo', name: '東京本社' }],
  },
  グループ選択: {
    type: 'GROUP_SELECT',
    value: [{ code: 'sales', name: '営業部' }],
  },
  作成者: { type: 'CREATOR', value: { code: 'taro', name: '田中 太郎' } },
  テーブル: {
    type: 'SUBTABLE',
    value: [
      { id: '1', value: { 明細名: { type: 'SINGLE_LINE_TEXT', value: 'りんご' } } },
      { id: '2', value: { 明細名: { type: 'SINGLE_LINE_TEXT', value: 'みかん' } } },
    ],
  },
  空のテーブル: { type: 'SUBTABLE', value: [] },
} as unknown as kintoneAPI.RecordData;

describe('evaluateCondition (@repo/kintone-react/condition)', () => {
  test('基本的な文字列・空判定を正しく評価する', () => {
    expect(evaluateCondition({ fieldCode: '文字列', conditionType: 'always' }, record)).toBe(true);
    expect(evaluateCondition({ fieldCode: '空文字', conditionType: 'empty' }, record)).toBe(true);
    expect(evaluateCondition({ fieldCode: '文字列', conditionType: 'full' }, record)).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '文字列', conditionType: 'equal', conditionValue: 'かきくけこ' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '文字列', conditionType: 'includes', conditionValue: 'くけ' },
        record
      )
    ).toBe(true);
  });

  test('数値比較では空のフィールドを0として誤判定しない', () => {
    expect(
      evaluateCondition(
        { fieldCode: '数値', conditionType: 'greaterOrEqual', conditionValue: '100' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '数値', conditionType: 'greater', conditionValue: '100' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '空数値', conditionType: 'lessOrEqual', conditionValue: '0' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '空数値', conditionType: 'less', conditionValue: '10' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '空数値', conditionType: 'greaterOrEqual', conditionValue: '0' },
        record
      )
    ).toBe(false);
  });

  test('時刻(TIME)フィールドの一致・大小比較を正しく評価する', () => {
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'equal', conditionValue: '9:30' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'notEqual', conditionValue: '9:30' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'greater', conditionValue: '08:00' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'greaterOrEqual', conditionValue: '09:30' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'less', conditionValue: '09:30' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '時刻', conditionType: 'lessOrEqual', conditionValue: '10:00' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '空時刻', conditionType: 'lessOrEqual', conditionValue: '10:00' },
        record
      )
    ).toBe(false);
  });

  test('日時(DATETIME)はローカルタイムゾーンの日付として比較する', () => {
    const expectedDate = formatLocalDate(new Date(localMorningIso));
    expect(
      evaluateCondition(
        {
          fieldCode: '日時',
          conditionType: 'dateEqual',
          dateValueType: 'fixed',
          dateValue: expectedDate,
          dateRelativeValue: '',
          dateRelativeUnit: 'day',
          datePreset: 'today',
        },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        {
          fieldCode: '日付',
          conditionType: 'dateEqual',
          dateValueType: 'fixed',
          dateValue: '2026-09-07',
          dateRelativeValue: '',
          dateRelativeUnit: 'day',
          datePreset: 'today',
        },
        record
      )
    ).toBe(true);
  });

  test('ユーザー・組織・グループ選択および作成者・更新者のselect条件をcodeで評価する', () => {
    expect(
      evaluateCondition(
        { fieldCode: 'ユーザー選択', conditionType: 'selectIncludes', conditionValue: 'taro' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'ユーザー選択', conditionType: 'selectIncludes', conditionValue: 'jiro' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: 'ユーザー選択', conditionType: 'selectNotIncludes', conditionValue: 'taro' },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: 'ユーザー選択', conditionType: 'selectNotIncludes', conditionValue: 'jiro' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '組織選択', conditionType: 'selectIncludes', conditionValue: 'tokyo' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: 'グループ選択', conditionType: 'selectIncludes', conditionValue: 'sales' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '作成者', conditionType: 'selectIncludes', conditionValue: 'taro' },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { fieldCode: '作成者', conditionType: 'selectNotIncludes', conditionValue: 'taro' },
        record
      )
    ).toBe(false);
  });

  test('サブテーブル内の条件を行ごとに評価する', () => {
    expect(
      evaluateCondition(
        {
          fieldCode: '明細名',
          subtableCode: 'テーブル',
          conditionType: 'equal',
          conditionValue: 'みかん',
        },
        record
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        {
          fieldCode: '明細名',
          subtableCode: 'テーブル',
          conditionType: 'equal',
          conditionValue: 'ぶどう',
        },
        record
      )
    ).toBe(false);
    expect(
      evaluateCondition(
        { fieldCode: '明細名', subtableCode: '空のテーブル', conditionType: 'empty' },
        record
      )
    ).toBe(true);
  });

  test('値が取り出せないフィールドでも例外にならず、未入力として扱う', () => {
    const brokenRecord = {
      作成者: { type: 'CREATOR', value: null },
    } as unknown as kintoneAPI.RecordData;

    expect(evaluateCondition({ fieldCode: '作成者', conditionType: 'empty' }, brokenRecord)).toBe(
      true
    );
    expect(evaluateCondition({ fieldCode: '作成者', conditionType: 'full' }, brokenRecord)).toBe(
      false
    );
  });

  test('日付の指定が壊れている場合は、条件を満たさないものとして扱う', () => {
    const broken = {
      fieldCode: '日付',
      conditionType: 'dateEqual',
    } as unknown as FieldConditionValue;

    expect(evaluateCondition(broken, record)).toBe(false);
  });
});
