import { describe, expect, it } from 'vitest';
import {
  buildConditionQuery,
  buildQuery,
  escapeQueryString,
  getFunctionsForFieldType,
  getOperatorsForFieldType,
  getValueInputType,
  hasUnsupportedClause,
  isFunctionValue,
  parseQuery,
  parseSingleCondition,
  unescapeQueryString,
} from './query-parser';

describe('query-parser helpers', () => {
  it('escapeQueryString / unescapeQueryString がダブルクォートとバックスラッシュを往復変換する', () => {
    const raw = 'say "hello" \\ world';
    const escaped = escapeQueryString(raw);
    expect(escaped).toBe('say \\"hello\\" \\\\ world');
    expect(unescapeQueryString(escaped)).toBe(raw);
  });

  it('フィールド種別ごとの演算子・関数・入力形式を返す', () => {
    expect(getOperatorsForFieldType('CHECK_BOX')).toEqual(['in', 'not in']);
    expect(getOperatorsForFieldType(undefined).length).toBeGreaterThan(5);
    expect(getFunctionsForFieldType('DATE').some((f) => f.value === 'TODAY()')).toBe(true);
    expect(getFunctionsForFieldType('UNKNOWN')).toEqual([]);
    expect(getValueInputType('is')).toBe('empty');
    expect(getValueInputType('in')).toBe('multiText');
    expect(getValueInputType('=')).toBe('text');
    expect(isFunctionValue('TODAY()')).toBe(true);
    expect(isFunctionValue('FROM_TODAY(-7, DAYS)')).toBe(true);
    expect(isFunctionValue('hello')).toBe(false);
    expect(isFunctionValue('TODAY() or (secret = "1")')).toBe(false);
    expect(isFunctionValue('FOO() or BAR()')).toBe(false);
  });
});

describe('parseQuery / buildQuery', () => {
  it('単一条件（文字列・数値・関数・like・in・is empty）を双方向変換できる', () => {
    const cases = [
      'status = "対応中"',
      'amount >= 1000',
      'due_date < TODAY()',
      'memo like "重要"',
      'memo not like "下書き"',
      'assignee in (LOGINUSER(), "alice")',
      'tags not in ("A", "B")',
      'attachment is empty',
      'attachment is not empty',
    ];

    for (const query of cases) {
      const parsed = parseQuery(query);
      expect(parsed, `parse failed: ${query}`).not.toBeNull();
      if (!parsed) throw new Error(`parse failed: ${query}`);
      expect(buildQuery(parsed)).toBe(query);
    }
  });

  it('クォートやバックスラッシュを含む文字列値をエスケープして安全に往復変換する', () => {
    const built = buildConditionQuery({
      id: '1',
      fieldCode: 'note',
      operator: '=',
      value: 'A "quoted" \\ path',
    });
    expect(built).toBe('note = "A \\"quoted\\" \\\\ path"');
    if (!built) throw new Error('built should not be null');

    const parsed = parseSingleCondition(built);
    expect(parsed?.value).toBe('A "quoted" \\ path');

    const inBuilt = buildConditionQuery({
      id: '2',
      fieldCode: 'tags',
      operator: 'in',
      value: 'tag "1"\nLOGINUSER()',
    });
    expect(inBuilt).toBe('tags in ("tag \\"1\\"", LOGINUSER())');
    if (!inBuilt) throw new Error('inBuilt should not be null');
    expect(parseSingleCondition(inBuilt)?.value).toBe('tag "1"\nLOGINUSER()');
  });

  it('複数グループ（括弧付き AND / OR 組み合わせ）をパースして元の構造へ戻せる', () => {
    const query = '(status = "対応中" and amount >= 100) or (status = "保留" and priority = "高")';
    const parsed = parseQuery(query);
    expect(parsed).not.toBeNull();
    if (!parsed) throw new Error('parsed should not be null');
    expect(parsed.groups).toHaveLength(2);
    expect(parsed.groups[0]?.innerJoin).toBe('and');
    expect(parsed.groups[1]?.joinWithPrevious).toBe('or');
    expect(buildQuery(parsed)).toBe(query);
  });

  it('like / not like は数値や関数風文字列でも必ずクォートし、関数インジェクション風入力もエスケープする', () => {
    expect(
      buildConditionQuery({
        id: '1',
        fieldCode: 'memo',
        operator: 'like',
        value: '123',
      })
    ).toBe('memo like "123"');
    expect(
      buildConditionQuery({
        id: '2',
        fieldCode: 'memo',
        operator: 'not like',
        value: 'TODAY()',
      })
    ).toBe('memo not like "TODAY()"');
    expect(
      buildConditionQuery({
        id: '3',
        fieldCode: 'status',
        operator: '=',
        value: 'TODAY() or (secret = "1")',
      })
    ).toBe('status = "TODAY() or (secret = \\"1\\")"');
  });

  it('文字列リテラル内の limit / offset / order by やフィールド名 limit は非対応句と誤認せずパースできる', () => {
    expect(hasUnsupportedClause('memo = "no limit"')).toBe(false);
    expect(hasUnsupportedClause('memo like "order by date and offset 1"')).toBe(false);
    expect(hasUnsupportedClause('limit = 10')).toBe(false);

    const parsed = parseQuery('memo = "no limit" and note like "order by date"');
    expect(parsed).not.toBeNull();
    expect(parsed?.groups[0]?.conditions).toHaveLength(2);
    expect(parsed?.groups[0]?.conditions[0]?.value).toBe('no limit');
    expect(parsed?.groups[0]?.conditions[1]?.value).toBe('order by date');
  });

  it('クォート外の order by / limit / offset や不正な in 構文・構文エラーは null を返す', () => {
    expect(hasUnsupportedClause('status = "open" limit 50')).toBe(true);
    expect(parseQuery('status = "open" order by $id desc')).toBeNull();
    expect(parseQuery('status = "open" limit 100')).toBeNull();
    expect(parseQuery('status = "open" offset 10')).toBeNull();
    expect(parseQuery('amount in (100, 200)')).toBeNull();
    expect(parseQuery('tags in ("A", invalid)')).toBeNull();
    expect(parseQuery('tags in ("A",)')).toBeNull();
    expect(parseQuery('(status = "open"')).toBeNull();
    expect(parseQuery('status = "unclosed')).toBeNull();
  });

  it('空文字クエリは空の BuilderState を返し、buildQuery も空文字になる', () => {
    const parsed = parseQuery('   ');
    expect(parsed).toEqual({ groups: [] });
    if (!parsed) throw new Error('parsed should not be null');
    expect(buildQuery(parsed)).toBe('');
  });
});
