import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, test } from 'vitest';
import { combineDstQuery, escapeQueryValue, isEmptyKeyField } from './query';

const field = (value: unknown, type: string): kintoneAPI.Field =>
  ({ type, value }) as unknown as kintoneAPI.Field;

describe('escapeQueryValue', () => {
  test('ダブルクォートをエスケープする', () => {
    expect(escapeQueryValue('12" パイプ')).toBe('12\\" パイプ');
  });

  test('バックスラッシュをエスケープする', () => {
    expect(escapeQueryValue('C:\\path')).toBe('C:\\\\path');
  });

  test('クエリの構造を変えようとする値も文字列リテラルの中に閉じ込める', () => {
    expect(escapeQueryValue('x") or $id > ("0')).toBe('x\\") or $id > (\\"0');
  });
});

describe('combineDstQuery', () => {
  test('更新先の絞り込み条件とキーの条件を、それぞれ括弧で囲んで結合する', () => {
    expect(combineDstQuery('status in ("有効")', 'dstKey in ("A")')).toBe(
      '(status in ("有効")) and (dstKey in ("A"))'
    );
  });

  test('or を含む絞り込み条件でも、キーの条件が全体に掛かる', () => {
    expect(combineDstQuery('status = "未処理" or status = "対応中"', 'dstKey in ("A")')).toBe(
      '(status = "未処理" or status = "対応中") and (dstKey in ("A"))'
    );
  });

  test('絞り込み条件が空の場合はキーの条件だけを使う', () => {
    expect(combineDstQuery('', 'dstKey in ("A")')).toBe('dstKey in ("A")');
    expect(combineDstQuery('   ', 'dstKey in ("A")')).toBe('dstKey in ("A")');
  });
});

describe('isEmptyKeyField', () => {
  test.each([
    ['空文字', field('', 'SINGLE_LINE_TEXT')],
    ['空白のみ', field('  ', 'SINGLE_LINE_TEXT')],
    ['未入力の日付', field(null, 'DATE')],
    ['未選択のチェックボックス', field([], 'CHECK_BOX')],
    ['未選択のユーザー選択', field([], 'USER_SELECT')],
  ])('%s のキーは空とみなす', (_label, keyField) => {
    expect(isEmptyKeyField(keyField)).toBe(true);
  });

  test.each([
    ['文字列', field('A001', 'SINGLE_LINE_TEXT')],
    ['数値の0', field('0', 'NUMBER')],
    ['選択済みのチェックボックス', field(['A'], 'CHECK_BOX')],
  ])('%s のキーは空とみなさない', (_label, keyField) => {
    expect(isEmptyKeyField(keyField)).toBe(false);
  });
});
