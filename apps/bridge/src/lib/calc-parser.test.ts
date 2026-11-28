import { describe, expect, test } from 'vitest';
import { isValidCalcExpression, safeEvaluate } from './calc-parser';

describe('safeEvaluate', () => {
  test.each([
    ['1 + 2', 3],
    ['10 - 4', 6],
    ['3 * 4', 12],
    ['10 / 4', 2.5],
    ['1.5 + 2.25', 3.75],
  ])('四則演算を評価する: %s', (expression, expected) => {
    expect(safeEvaluate(expression)).toBe(expected);
  });

  test('乗除算を加減算より優先する', () => {
    expect(safeEvaluate('2 + 3 * 4')).toBe(14);
  });

  test('括弧で優先順位を変更できる', () => {
    expect(safeEvaluate('(2 + 3) * 4')).toBe(20);
  });

  test('入れ子の括弧を評価する', () => {
    expect(safeEvaluate('((1 + 2) * (3 + 4)) / 3')).toBe(7);
  });

  test('単項マイナスを評価する', () => {
    expect(safeEvaluate('-5 + 3')).toBe(-2);
    expect(safeEvaluate('10 * -2')).toBe(-20);
    expect(safeEvaluate('--3')).toBe(3);
  });

  test('空白の有無に関わらず評価する', () => {
    expect(safeEvaluate('1+2*3')).toBe(7);
    expect(safeEvaluate('  1  +  2  ')).toBe(3);
  });

  test('0除算はInfinityを返す', () => {
    expect(safeEvaluate('1 / 0')).toBe(Number.POSITIVE_INFINITY);
  });

  test.each([
    ['空文字', ''],
    ['空白のみ', '   '],
    ['閉じ括弧がない', '(1 + 2'],
    ['演算子が連続する', '1 + * 2'],
    ['末尾に演算子がある', '1 +'],
    ['式の後に余分なトークンがある', '1 + 2)'],
    ['数値以外の文字を含む', '1 + a'],
    ['関数呼び出しを含む', 'alert(1)'],
  ])('無効な式はNaNを返す: %s', (_label, expression) => {
    expect(safeEvaluate(expression)).toBeNaN();
  });

  test('JavaScriptの式として評価されない', () => {
    // eval / Function を使っていないことの確認
    expect(safeEvaluate('1;globalThis.__leaked = true')).toBeNaN();
    expect((globalThis as Record<string, unknown>).__leaked).toBeUndefined();
  });
});

describe('isValidCalcExpression', () => {
  test('空文字は有効とみなす', () => {
    expect(isValidCalcExpression('')).toBe(true);
    expect(isValidCalcExpression('   ')).toBe(true);
  });

  test('フィールドコードを含む式を検証する', () => {
    expect(isValidCalcExpression('{{fieldCode:単価}} * {{fieldCode:数量}}')).toBe(true);
    expect(isValidCalcExpression('({{fieldCode:単価}} + 100) * 1.1')).toBe(true);
  });

  test('構文が誤っている式は無効とみなす', () => {
    expect(isValidCalcExpression('{{fieldCode:単価}} * ')).toBe(false);
    expect(isValidCalcExpression('({{fieldCode:単価}}')).toBe(false);
  });
});
