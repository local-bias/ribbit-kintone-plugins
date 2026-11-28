import { describe, expect, test } from 'vitest';
import { getValueCellAttributes } from './cell-attributes';

describe('getValueCellAttributes', () => {
  test('列幅が指定されている場合は data-custom-width を付与する', () => {
    expect(getValueCellAttributes({ width: 200, fieldType: 'SINGLE_LINE_TEXT' })).toEqual({
      'data-custom-width': '',
    });
  });

  test.each([0, -1, Number.POSITIVE_INFINITY, Number.NaN])(
    '列幅が未指定または不正な値(%s)の場合は data-custom-width を付与しない',
    (width) => {
      expect(getValueCellAttributes({ width, fieldType: 'SINGLE_LINE_TEXT' })).toEqual({});
    }
  );

  test.each(['NUMBER', 'CALC'] as const)('%s フィールドは data-right を付与する', (fieldType) => {
    expect(getValueCellAttributes({ width: 0, fieldType })).toEqual({ 'data-right': '' });
  });

  test('列幅指定と右寄せの両方を付与できる', () => {
    expect(getValueCellAttributes({ width: 120, fieldType: 'NUMBER' })).toEqual({
      'data-custom-width': '',
      'data-right': '',
    });
  });
});
