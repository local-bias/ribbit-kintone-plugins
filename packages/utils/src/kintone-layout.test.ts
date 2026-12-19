import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { extractSpacerElementIds, flatLayout, flatLayoutRow } from './kintone-layout';

const textField = (code: string) =>
  ({ type: 'SINGLE_LINE_TEXT', code, size: { width: '200' } }) as kintoneAPI.LayoutField;

describe('flatLayoutRow', () => {
  it('1 行のフィールド配列を浅いコピーで返す', () => {
    const f1 = textField('a');
    const f2 = textField('b');
    const row = { type: 'ROW', fields: [f1, f2] } as kintoneAPI.layout.Row;

    const result = flatLayoutRow(row);
    expect(result).toEqual([f1, f2]);
    expect(result).not.toBe(row.fields);
  });
});

describe('flatLayout', () => {
  it('ROW・SUBTABLE・ネストされた GROUP を再帰的に平坦化し、未知 type は無視する', () => {
    const f1 = textField('top');
    const f2 = textField('in_subtable');
    const f3 = textField('in_group');
    const f4 = textField('in_nested_group');

    const layout = [
      { type: 'ROW', fields: [f1] },
      { type: 'SUBTABLE', code: 'tbl', fields: [f2] },
      {
        type: 'GROUP',
        code: 'grp1',
        layout: [
          { type: 'ROW', fields: [f3] },
          {
            type: 'GROUP',
            code: 'grp2',
            layout: [{ type: 'ROW', fields: [f4] }],
          },
        ],
      },
      { type: 'UNKNOWN' },
    ] as unknown as kintoneAPI.Layout;

    expect(flatLayout(layout)).toEqual([f1, f2, f3, f4]);
  });
});

describe('extractSpacerElementIds', () => {
  it('ネストされた GROUP / ROW 内の SPACER 要素 ID を重複なく抽出する', () => {
    const layout = [
      {
        type: 'ROW',
        fields: [
          { type: 'SPACER', elementId: 'sp_top' },
          { type: 'SPACER', elementId: '  ' },
          { type: 'SPACER', elementId: 'sp_dup' },
        ],
      },
      {
        type: 'GROUP',
        layout: [
          {
            type: 'ROW',
            fields: [
              { type: 'SPACER', elementId: 'sp_group' },
              { type: 'SPACER', elementId: 'sp_dup' },
            ],
          },
        ],
      },
      null,
    ];
    expect(extractSpacerElementIds(layout)).toEqual(['sp_top', 'sp_dup', 'sp_group']);
  });
});
