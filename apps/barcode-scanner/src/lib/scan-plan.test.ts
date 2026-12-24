import { describe, expect, it } from 'vitest';
import {
  buildCreateUrl,
  buildRecordUrl,
  buildSearchQuery,
  escapeQueryString,
  normalizePrefillValue,
  PREFILL_TTL_MS,
  planFieldUpdates,
  readPendingPrefill,
  resolveFormats,
  resolveSeparator,
  splitScannedText,
  toNumberText,
} from './scan-plan';

const target = (fieldCode: string) => ({ id: fieldCode, fieldCode });

describe('resolveFormats', () => {
  it('種類ごとに読み取る形式を絞る', () => {
    expect(resolveFormats('all')).toEqual([]);
    expect(resolveFormats('qr')).toContain('QRCode');
    expect(resolveFormats('barcode')).toEqual(['AllLinear']);
  });
});

describe('区切り文字', () => {
  it('\\t と \\n を実際の文字に直す', () => {
    expect(resolveSeparator('\\t')).toBe('\t');
    expect(resolveSeparator('\\n')).toBe('\n');
    expect(resolveSeparator(',')).toBe(',');
  });

  it('空なら分けず、改行は CRLF もまとめて扱う', () => {
    expect(splitScannedText('A,B', '')).toEqual(['A,B']);
    expect(splitScannedText('A,B,C', ',')).toEqual(['A', 'B', 'C']);
    expect(splitScannedText('A\r\nB', '\\n')).toEqual(['A', 'B']);
    expect(splitScannedText('A\tB', '\\t')).toEqual(['A', 'B']);
  });
});

describe('toNumberText', () => {
  it('桁区切りと空白を取り除き、kintone 数値非対応の形式は null', () => {
    expect(toNumberText(' 1,200 ')).toBe('1200');
    expect(toNumberText('1,234,567.89')).toBe('1234567.89');
    expect(toNumberText('-3.5')).toBe('-3.5');
    expect(toNumberText('4901234567894')).toBe('4901234567894');
    expect(toNumberText('12E34')).toBeNull();
    expect(toNumberText('+100')).toBeNull();
    expect(toNumberText('.5')).toBeNull();
    expect(toNumberText('5.')).toBeNull();
    expect(toNumberText('1,2,3')).toBeNull();
    expect(toNumberText(',,,5')).toBeNull();
    expect(toNumberText('12a')).toBeNull();
    expect(toNumberText('')).toBeNull();
  });
});

describe('planFieldUpdates', () => {
  const fields = {
    品番: { type: 'SINGLE_LINE_TEXT', lookup: true },
    数量: { type: 'NUMBER' },
    備考: { type: 'MULTI_LINE_TEXT' },
    担当: { type: 'USER_SELECT' },
  };

  it('区切りなしなら最初の入力先に値全体を入れ、ルックアップを指示する', () => {
    const plan = planFieldUpdates({
      text: ' ABC-001 ',
      separator: '',
      targets: [target('品番'), target('数量')],
      fields,
    });
    expect(plan.updates).toEqual([{ fieldCode: '品番', value: 'ABC-001', lookup: true }]);
    expect(plan.skipped).toEqual([]);
    expect(plan.extraParts).toBe(0);
  });

  it('区切り文字で分けた値を順に入れ、数値でないものは飛ばす', () => {
    const plan = planFieldUpdates({
      text: 'ABC-001,十,メモ,余り',
      separator: ',',
      targets: [target('品番'), target('数量'), target('備考')],
      fields,
    });
    expect(plan.updates).toEqual([
      { fieldCode: '品番', value: 'ABC-001', lookup: true },
      { fieldCode: '備考', value: 'メモ', lookup: false },
    ]);
    expect(plan.skipped).toEqual([{ fieldCode: '数量', reason: 'notNumber' }]);
    expect(plan.extraParts).toBe(1);
  });

  it('複数行のフィールドには、区切りなしなら改行も前後の空白もそのまま入れる', () => {
    const plan = planFieldUpdates({
      text: ' 1行目\n2行目 ',
      separator: '',
      targets: [target('備考')],
      fields,
    });
    expect(plan.updates[0]?.value).toBe(' 1行目\n2行目 ');
  });

  it('入力できない種類やフォームにないフィールド、未選択の入力先を扱う', () => {
    const plan = planFieldUpdates({
      text: 'a,b',
      separator: ',',
      targets: [target(''), target('担当'), target('消えた')],
      fields,
    });
    expect(plan.updates).toEqual([]);
    expect(plan.skipped).toEqual([
      { fieldCode: '担当', reason: 'unsupported' },
      { fieldCode: '消えた', reason: 'missing' },
    ]);
  });
});

describe('検索クエリ', () => {
  it('文字列は引用符とバックスラッシュをエスケープする', () => {
    expect(escapeQueryString('a"b\\c')).toBe('a\\"b\\\\c');
    expect(
      buildSearchQuery({ fieldCode: '品番', fieldType: 'SINGLE_LINE_TEXT', value: ' A"1 ' })
    ).toBe('品番 = "A\\"1"');
  });

  it('数値フィールドは数値として比べ、数値でなければ null', () => {
    expect(
      buildSearchQuery({ fieldCode: 'JAN', fieldType: 'NUMBER', value: '4901234567894' })
    ).toBe('JAN = 4901234567894');
    expect(buildSearchQuery({ fieldCode: 'JAN', fieldType: 'NUMBER', value: '1,200' })).toBe(
      'JAN = 1200'
    );
    expect(buildSearchQuery({ fieldCode: 'JAN', fieldType: 'NUMBER', value: '12E34' })).toBeNull();
    expect(buildSearchQuery({ fieldCode: 'JAN', fieldType: 'NUMBER', value: 'abc' })).toBeNull();
    expect(buildSearchQuery({ fieldCode: '品番', fieldType: 'LINK', value: '  ' })).toBeNull();
  });

  it('改行入りの文字列や非対応フィールド型は null', () => {
    expect(
      buildSearchQuery({ fieldCode: '品番', fieldType: 'SINGLE_LINE_TEXT', value: 'A\nB' })
    ).toBeNull();
    expect(
      buildSearchQuery({ fieldCode: 'URL', fieldType: 'LINK', value: 'https://example.com\r\n' })
    ).toBe('URL = "https://example.com"');
    expect(
      buildSearchQuery({ fieldCode: 'URL', fieldType: 'LINK', value: 'https://a\rhttps://b' })
    ).toBeNull();
    expect(
      buildSearchQuery({ fieldCode: '備考', fieldType: 'MULTI_LINE_TEXT', value: 'abc' })
    ).toBeNull();
  });
});

describe('normalizePrefillValue', () => {
  it('フィールド型に合わせてプリフィル値を正規化し、不正な値は null', () => {
    expect(normalizePrefillValue('NUMBER', ' 1,200 ')).toBe('1200');
    expect(normalizePrefillValue('NUMBER', 'abc')).toBeNull();
    expect(normalizePrefillValue('SINGLE_LINE_TEXT', ' ABC ')).toBe('ABC');
    expect(normalizePrefillValue('SINGLE_LINE_TEXT', 'A\nB')).toBeNull();
    expect(normalizePrefillValue('USER_SELECT', 'user')).toBeNull();
  });
});

describe('URL', () => {
  const base = { origin: 'https://example.cybozu.com', appId: 12 };

  it('PC とモバイルの詳細画面', () => {
    expect(buildRecordUrl({ ...base, mobile: false, recordId: 5 })).toBe(
      'https://example.cybozu.com/k/12/show#record=5'
    );
    expect(buildRecordUrl({ ...base, mobile: true, recordId: 5 })).toBe(
      'https://example.cybozu.com/k/m/12/show?record=5'
    );
  });

  it('ゲストスペースの作成画面', () => {
    expect(buildCreateUrl({ ...base, guestSpaceId: '3', mobile: false })).toBe(
      'https://example.cybozu.com/k/guest/3/12/edit'
    );
    expect(buildCreateUrl({ ...base, guestSpaceId: '3', mobile: true })).toBe(
      'https://example.cybozu.com/k/guest/3/m/12/edit'
    );
  });
});

describe('readPendingPrefill', () => {
  const now = 1_000_000;
  const raw = (value: object) => JSON.stringify(value);
  const valid = { appId: '12', fieldCode: '品番', value: 'A1', createdAt: now - 1000 };

  it('同じアプリで期限内なら返す', () => {
    expect(readPendingPrefill({ raw: raw(valid), appId: '12', now })).toEqual(valid);
  });

  it('別のアプリ、期限切れ、壊れた値は無視する', () => {
    expect(readPendingPrefill({ raw: raw(valid), appId: '13', now })).toBeNull();
    expect(
      readPendingPrefill({
        raw: raw({ ...valid, createdAt: now - PREFILL_TTL_MS - 1 }),
        appId: '12',
        now,
      })
    ).toBeNull();
    expect(readPendingPrefill({ raw: '{', appId: '12', now })).toBeNull();
    expect(readPendingPrefill({ raw: null, appId: '12', now })).toBeNull();
    expect(readPendingPrefill({ raw: raw({ appId: '12' }), appId: '12', now })).toBeNull();
  });
});
