import { describe, expect, it } from 'vitest';
import {
  type DeleteGuardState,
  exceedsMaxRecords,
  extractRecordIds,
  getDeleteBlockReason,
  isCountConfirmed,
  parseCountInput,
} from './delete-guard';

describe('parseCountInput', () => {
  it('半角・全角・カンマ・「件」を読める', () => {
    expect(parseCountInput('120')).toBe(120);
    expect(parseCountInput('１２０')).toBe(120);
    expect(parseCountInput('1,200')).toBe(1200);
    expect(parseCountInput(' 1,200件 ')).toBe(1200);
  });

  it('数値でない入力は null', () => {
    expect(parseCountInput('')).toBeNull();
    expect(parseCountInput('abc')).toBeNull();
    expect(parseCountInput('-3')).toBeNull();
    expect(parseCountInput('1.5')).toBeNull();
  });
});

describe('isCountConfirmed', () => {
  it('件数が一致したときだけ true', () => {
    expect(isCountConfirmed('35', 35)).toBe(true);
    expect(isCountConfirmed('34', 35)).toBe(false);
  });

  it('対象 0 件は常に false', () => {
    expect(isCountConfirmed('0', 0)).toBe(false);
  });
});

describe('exceedsMaxRecords', () => {
  it('上限 0 は無制限', () => {
    expect(exceedsMaxRecords(100_000, 0)).toBe(false);
  });

  it('上限ちょうどは超えていない', () => {
    expect(exceedsMaxRecords(500, 500)).toBe(false);
    expect(exceedsMaxRecords(501, 500)).toBe(true);
  });
});

describe('extractRecordIds', () => {
  it('$id から数値の ID を取り出し、読めないものは除く', () => {
    expect(
      extractRecordIds([
        { $id: { type: '__ID__', value: '3' } },
        { $id: { type: '__ID__', value: 'x' } },
        { title: { value: 'no id' } },
        { $id: { type: '__ID__', value: '10' } },
      ])
    ).toEqual([3, 10]);
  });
});

describe('getDeleteBlockReason', () => {
  const base: DeleteGuardState = {
    targetCount: 10,
    maxRecords: 0,
    backupRequired: true,
    backupSaved: true,
    countConfirmationRequired: true,
    countInput: '10',
  };

  it('すべて満たせば null', () => {
    expect(getDeleteBlockReason(base)).toBeNull();
  });

  it('対象 0 件', () => {
    expect(getDeleteBlockReason({ ...base, targetCount: 0 })).toBe('empty');
  });

  it('上限超過はバックアップより先に止める', () => {
    expect(getDeleteBlockReason({ ...base, maxRecords: 5, backupSaved: false })).toBe('overLimit');
  });

  it('バックアップ未保存', () => {
    expect(getDeleteBlockReason({ ...base, backupSaved: false })).toBe('backupMissing');
  });

  it('バックアップ不要なら未保存でも進める', () => {
    expect(getDeleteBlockReason({ ...base, backupRequired: false, backupSaved: false })).toBeNull();
  });

  it('件数の入力違い', () => {
    expect(getDeleteBlockReason({ ...base, countInput: '9' })).toBe('countMismatch');
  });

  it('件数入力が不要なら空欄でも進める', () => {
    expect(
      getDeleteBlockReason({ ...base, countConfirmationRequired: false, countInput: '' })
    ).toBeNull();
  });
});
