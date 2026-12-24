import { describe, expect, it } from 'vitest';
import {
  buildCandidateCondition,
  buildPeriodMatcher,
  escapeQueryString,
  extractSeq,
  fiscalYearOf,
  formatNumber,
  hasPeriodIdentifier,
  isDuplicateError,
  type NumberingRule,
  nextSeq,
  periodKey,
  toDateParts,
  validateTemplate,
} from './numbering';

const rule = (overrides: Partial<NumberingRule> = {}): NumberingRule => ({
  template: 'No.{yyyy}-{seq}',
  digits: 4,
  reset: 'year',
  fiscalStartMonth: 4,
  ...overrides,
});

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('validateTemplate', () => {
  it('{seq} はちょうど1つ必要', () => {
    expect(validateTemplate('No.{yyyy}-{seq}')).toBeNull();
    expect(validateTemplate('No.{yyyy}')).toBe('noSeq');
    expect(validateTemplate('{seq}-{seq}')).toBe('multipleSeq');
  });
});

describe('hasPeriodIdentifier', () => {
  it('リセット単位を区別できる日付記号の有無を判定する', () => {
    expect(hasPeriodIdentifier({ template: 'INV-{seq}', reset: 'none' })).toBe(true);
    expect(hasPeriodIdentifier({ template: 'INV-{seq}', reset: 'year' })).toBe(false);
    expect(hasPeriodIdentifier({ template: 'No.{yyyy}-{seq}', reset: 'year' })).toBe(true);
    expect(hasPeriodIdentifier({ template: 'No.{yyyy}-{seq}', reset: 'month' })).toBe(false);
    expect(hasPeriodIdentifier({ template: '{yyyy}{MM}-{seq}', reset: 'month' })).toBe(true);
    expect(hasPeriodIdentifier({ template: '{yyyy}{MM}-{seq}', reset: 'fiscalYear' })).toBe(true);
    expect(hasPeriodIdentifier({ template: 'FY{fy}-{seq}', reset: 'fiscalYear' })).toBe(true);
    expect(hasPeriodIdentifier({ template: '{yyyy}-{seq}', reset: 'fiscalYear' })).toBe(false);
    expect(hasPeriodIdentifier({ template: '{yyyy}{MM}{dd}-{seq}', reset: 'day' })).toBe(true);
    expect(hasPeriodIdentifier({ template: '{yyyy}{MM}-{seq}', reset: 'day' })).toBe(false);
  });
});

describe('formatNumber', () => {
  it('日付の記号と連番を埋め、桁数に満たない連番は0で埋める', () => {
    expect(formatNumber(rule(), d(2026, 12, 24), 7)).toBe('No.2026-0007');
    expect(
      formatNumber(rule({ template: 'INV{yy}{MM}{dd}-{seq}', digits: 3 }), d(2027, 1, 5), 12)
    ).toBe('INV270105-012');
  });

  it('桁数を超えた連番はそのまま伸ばす', () => {
    expect(formatNumber(rule(), d(2026, 1, 1), 12345)).toBe('No.2026-12345');
  });

  it('年度は開始月より前なら前年になる', () => {
    expect(fiscalYearOf(d(2027, 3, 31), 4)).toBe(2026);
    expect(fiscalYearOf(d(2027, 4, 1), 4)).toBe(2027);
    expect(formatNumber(rule({ template: 'FY{fy}-{seq}' }), d(2027, 3, 31), 1)).toBe('FY2026-0001');
    expect(formatNumber(rule({ template: '{fyy}-{seq}', digits: 2 }), d(2027, 1, 1), 3)).toBe(
      '26-03'
    );
  });
});

describe('buildPeriodMatcher', () => {
  it('年ごとなら同じ年の番号だけを数える', () => {
    const matcher = buildPeriodMatcher(rule(), d(2026, 12, 24));
    expect(matcher.likeText).toBe('2026');
    expect(extractSeq(matcher, 'No.2026-0012')).toBe(12);
    expect(extractSeq(matcher, 'No.2025-0099')).toBeNull();
    expect(extractSeq(matcher, 'x No.2026-0012')).toBeNull();
    expect(nextSeq(matcher, ['No.2026-0012', 'No.2026-0103', 'No.2025-0999', ''])).toBe(104);
  });

  it('期間より細かい日付の記号は何が来てもよい部分になる', () => {
    const matcher = buildPeriodMatcher(
      rule({ template: '{yyyy}{MM}{dd}-{seq}', reset: 'month' }),
      d(2026, 12, 24)
    );
    expect(matcher.likeText).toBe('202612');
    expect(extractSeq(matcher, '20261201-0003')).toBe(3);
    expect(extractSeq(matcher, '20261101-0003')).toBeNull();
  });

  it('年度ごと + {yyyy}{MM} 書式は同じ年度のみを数え、前年度・翌年度を除外する', () => {
    const matcher = buildPeriodMatcher(
      rule({ template: '{yyyy}{MM}-{seq}', reset: 'fiscalYear', fiscalStartMonth: 4 }),
      d(2027, 2, 1) // FY2026 (2026/04 〜 2027/03)
    );
    expect(matcher.likeText).toBe('');
    expect(
      nextSeq(matcher, ['202603-0099', '202604-0002', '202612-0007', '202701-0008', '202704-0050'])
    ).toBe(9);
  });

  it('年度開始月が1月の場合は {yyyy} を同じ年度として固定する', () => {
    const matcher = buildPeriodMatcher(
      rule({ template: '{yyyy}-{seq}', reset: 'fiscalYear', fiscalStartMonth: 1 }),
      d(2026, 5, 1)
    );
    expect(matcher.likeText).toBe('2026');
    expect(nextSeq(matcher, ['2025-0099', '2026-0005', '2027-0010'])).toBe(6);
  });

  it('振り直さない場合は日付が何でも数える', () => {
    const matcher = buildPeriodMatcher(rule({ reset: 'none' }), d(2026, 1, 1));
    expect(nextSeq(matcher, ['No.2024-0010', 'No.2026-0002'])).toBe(11);
  });

  it('文字に正規表現の記号が入っていてもそのまま扱う', () => {
    const matcher = buildPeriodMatcher(rule({ template: 'A.(B)+{seq}' }), d(2026, 1, 1));
    expect(extractSeq(matcher, 'A.(B)+0001')).toBe(1);
    expect(extractSeq(matcher, 'AX(B)+0001')).toBeNull();
  });

  it('可変日付の直後に続く英数字や記号のみのチャンクは likeText に使わない', () => {
    expect(
      buildPeriodMatcher(rule({ template: 'A{dd}2026-{seq}', reset: 'year' }), d(2026, 1, 1))
        .likeText
    ).toBe('');
    expect(
      buildPeriodMatcher(rule({ template: '"{seq}', reset: 'none' }), d(2026, 1, 1)).likeText
    ).toBe('');
  });
});

describe('検索の条件', () => {
  it('安全な検索トークンがあれば like で絞り、なければ空でないものを調べる', () => {
    expect(
      buildCandidateCondition(
        '番号',
        buildPeriodMatcher(rule({ template: 'INV-{yyyy}-{seq}' }), d(2026, 1, 1))
      )
    ).toBe('番号 like "2026"');
    expect(
      buildCandidateCondition(
        '番号',
        buildPeriodMatcher(rule({ template: '"{seq}' }), d(2026, 1, 1))
      )
    ).toBe('番号 != ""');
    expect(
      buildCandidateCondition(
        '番号',
        buildPeriodMatcher(rule({ template: '{seq}' }), d(2026, 1, 1))
      )
    ).toBe('番号 != ""');
    expect(escapeQueryString('a\\b"c')).toBe('a\\\\b\\"c');
  });
});

describe('toDateParts', () => {
  it('日付はそのまま、日時は指定タイムゾーンまたは端末時刻で、読めなければ null', () => {
    expect(toDateParts('2026-12-24')).toEqual(d(2026, 12, 24));
    expect(toDateParts('2026-12-31T16:00:00Z', 'Asia/Tokyo')).toEqual(d(2027, 1, 1));
    expect(toDateParts('2026-12-31T16:00:00Z', 'UTC')).toEqual(d(2026, 12, 31));
    const local = new Date(2026, 0, 2, 9, 0);
    expect(toDateParts(local)).toEqual(d(2026, 1, 2));
    expect(toDateParts(local.toISOString())).toEqual(d(2026, 1, 2));
    expect(toDateParts('')).toBeNull();
    expect(toDateParts('abc')).toBeNull();
    expect(toDateParts(undefined)).toBeNull();
  });
});

describe('periodKey', () => {
  it('単位ごとに期間を分ける', () => {
    expect(periodKey('none', d(2026, 5, 1), 4)).toBe('all');
    expect(periodKey('year', d(2026, 5, 1), 4)).toBe('2026');
    expect(periodKey('fiscalYear', d(2026, 3, 1), 4)).toBe('FY2025');
    expect(periodKey('month', d(2026, 5, 1), 4)).toBe('2026-05');
    expect(periodKey('day', d(2026, 5, 1), 4)).toBe('2026-05-01');
  });
});

describe('isDuplicateError', () => {
  it('CB_VA01 かつ対象フィールド単独のエラーだけを候補として扱う', () => {
    const error = { code: 'CB_VA01', errors: { 'record.番号.value': { messages: ['重複'] } } };
    expect(isDuplicateError(error, '番号')).toBe(true);
    expect(isDuplicateError(error, 'ほか')).toBe(false);
    expect(
      isDuplicateError(
        {
          code: 'CB_VA01',
          errors: {
            'record.番号.value': { messages: ['重複'] },
            'record.必須.value': { messages: ['必須'] },
          },
        },
        '番号'
      )
    ).toBe(false);
    expect(
      isDuplicateError(
        { code: 'GAIA_RE01', errors: { 'record.番号.value': { messages: ['x'] } } },
        '番号'
      )
    ).toBe(false);
    expect(isDuplicateError(new Error('x'), '番号')).toBe(false);
    expect(isDuplicateError(null, '番号')).toBe(false);
  });

  it('bulkRequest (results 配列) 形式の対象フィールド重複エラーを判定する', () => {
    const bulkDuplicate = {
      results: [
        {},
        {
          code: 'CB_VA01',
          errors: {
            'records[0].record.番号.value': { messages: ['重複'] },
            'records[3].record.番号.value': { messages: ['重複'] },
          },
        },
      ],
    };
    const bulkMixed = {
      results: [
        {},
        {
          code: 'CB_VA01',
          errors: {
            'records[0].record.番号.value': { messages: ['重複'] },
            'records[1].record.必須.value': { messages: ['必須'] },
          },
        },
      ],
    };
    expect(isDuplicateError(bulkDuplicate, '番号')).toBe(true);
    expect(isDuplicateError(bulkDuplicate, 'ほか')).toBe(false);
    expect(isDuplicateError(bulkMixed, '番号')).toBe(false);
    expect(isDuplicateError({ results: [{}, {}] }, '番号')).toBe(false);
  });
});
