import { describe, expect, it, vi } from 'vitest';

vi.mock('./global', () => ({ GUEST_SPACE_ID: undefined, LANGUAGE: 'ja' }));

const { planBulkNumbers, resolveBaseDate } = await import('./kintone');

const rule = {
  template: '{yyyy}{MM}-{seq}',
  digits: 3,
  reset: 'month' as const,
  fiscalStartMonth: 4,
};

describe('planBulkNumbers', () => {
  it('基準日の古い順・同じ日はIDの順に、期間ごとの続きの番号を付ける', () => {
    const plan = planBulkNumbers({
      rule,
      targets: [
        { id: '30', date: { year: 2026, month: 12, day: 2 } },
        { id: '10', date: { year: 2026, month: 12, day: 2 } },
        { id: '20', date: { year: 2026, month: 11, day: 30 } },
        { id: '40', date: { year: 2026, month: 12, day: 1 } },
      ],
      startSeqOf: (date) => (date.month === 12 ? 5 : 1),
    });
    expect(plan).toEqual([
      { id: '20', value: '202611-001' },
      { id: '40', value: '202612-005' },
      { id: '10', value: '202612-006' },
      { id: '30', value: '202612-007' },
    ]);
  });
});

describe('resolveBaseDate', () => {
  it('基準日のフィールドを使い、空なら今日にする', () => {
    const now = new Date(2026, 11, 24);
    expect(resolveBaseDate({ 請求日: { value: '2026-04-01' } }, '請求日', now)).toEqual({
      year: 2026,
      month: 4,
      day: 1,
    });
    expect(resolveBaseDate({ 請求日: { value: '' } }, '請求日', now)).toEqual({
      year: 2026,
      month: 12,
      day: 24,
    });
    expect(resolveBaseDate({}, '', now)).toEqual({ year: 2026, month: 12, day: 24 });
  });
});
