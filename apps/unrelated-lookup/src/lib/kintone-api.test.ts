import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, test } from 'vitest';
import { getEscapedQueryValue, getQueryValue } from './kintone-api';

describe('getEscapedQueryValue', () => {
  test('エスケープが不要な値はそのまま返す', () => {
    expect(getEscapedQueryValue('サンプル商品')).toBe('サンプル商品');
  });

  test('ダブルクォートをエスケープする', () => {
    expect(getEscapedQueryValue('A"B')).toBe('A\\"B');
  });

  test('複数のダブルクォートをすべてエスケープする', () => {
    expect(getEscapedQueryValue('A"B"C')).toBe('A\\"B\\"C');
  });

  test('バックスラッシュをエスケープする', () => {
    expect(getEscapedQueryValue('A\\B')).toBe('A\\\\B');
  });

  test('複数のバックスラッシュをすべてエスケープする', () => {
    expect(getEscapedQueryValue('C:\\tmp\\a')).toBe('C:\\\\tmp\\\\a');
  });

  test('バックスラッシュを先にエスケープしてから、ダブルクォートをエスケープする', () => {
    expect(getEscapedQueryValue('a\\"b')).toBe('a\\\\\\"b');
  });
});

/** 生成されたクエリー値のリテラルが、kintoneのクエリー記法として解釈可能かを検証する */
const parseQueryLiteral = (literal: string): string => {
  expect(literal.startsWith('"')).toBe(true);
  expect(literal.endsWith('"')).toBe(true);

  const body = literal.slice(1, -1);
  let parsed = '';
  for (let i = 0; i < body.length; i++) {
    const char = body[i]!;
    if (char === '\\') {
      const next = body[i + 1];
      if (next !== '\\' && next !== '"') {
        throw new Error(`不正なエスケープシーケンスが含まれています: ${literal}`);
      }
      parsed += next;
      i++;
      continue;
    }
    if (char === '"') {
      throw new Error(`エスケープされていないダブルクォートが含まれています: ${literal}`);
    }
    parsed += char;
  }
  return parsed;
};

describe('getQueryValue', () => {
  const problematicValues = ['A"B"C', 'C:\\tmp\\a', '"quoted"', '株式会社"A"', 'a\\"b'];

  test.each(problematicValues)(
    '文字列1行フィールドの値 %j が、クエリー値として復元可能な形にエスケープされる',
    (value) => {
      const field = { type: 'SINGLE_LINE_TEXT', value } as kintoneAPI.Field;
      expect(parseQueryLiteral(getQueryValue(field) as string)).toBe(value);
    }
  );

  test.each(problematicValues)(
    'リンクフィールドの値 %j が、クエリー値として復元可能な形にエスケープされる',
    (value) => {
      const field = { type: 'LINK', value } as kintoneAPI.Field;
      expect(parseQueryLiteral(getQueryValue(field) as string)).toBe(value);
    }
  );

  test('チェックボックスフィールドの各値がエスケープされる', () => {
    const field = { type: 'CHECK_BOX', value: problematicValues } as kintoneAPI.Field;
    const queryValues = getQueryValue(field) as string[];
    expect(queryValues.map(parseQueryLiteral)).toEqual(problematicValues);
  });

  test('カテゴリーフィールドの各値がエスケープされる', () => {
    const field = { type: 'CATEGORY', value: problematicValues } as kintoneAPI.Field;
    const queryValues = getQueryValue(field) as string[];
    expect(queryValues.map(parseQueryLiteral)).toEqual(problematicValues);
  });

  test('ユーザー選択フィールドのコードがエスケープされる', () => {
    const field = {
      type: 'USER_SELECT',
      value: [{ code: 'user"a', name: 'ユーザーA' }],
    } as kintoneAPI.Field;
    const queryValues = getQueryValue(field) as string[];
    expect(queryValues.map(parseQueryLiteral)).toEqual(['user"a']);
  });

  test('作成者フィールドのコードがエスケープされる', () => {
    const field = {
      type: 'CREATOR',
      value: { code: 'user"a', name: 'ユーザーA' },
    } as kintoneAPI.Field;
    expect(parseQueryLiteral(getQueryValue(field) as string)).toBe('user"a');
  });

  test('添付ファイルフィールドのファイル名がエスケープされる', () => {
    const field = {
      type: 'FILE',
      value: [{ contentType: 'text/plain', fileKey: 'key', name: 'a"b".txt', size: '1' }],
    } as kintoneAPI.Field;
    const queryValues = getQueryValue(field) as string[];
    expect(queryValues.map(parseQueryLiteral)).toEqual(['a"b".txt']);
  });

  test('値がnullの場合は空文字のリテラルを返す', () => {
    const field = { type: 'SINGLE_LINE_TEXT', value: null } as unknown as kintoneAPI.Field;
    expect(getQueryValue(field)).toBe('""');
  });

  test('サブテーブルフィールドはクエリーに使用できない', () => {
    const field = { type: 'SUBTABLE', value: [] } as unknown as kintoneAPI.Field;
    expect(() => getQueryValue(field)).toThrow();
  });
});
