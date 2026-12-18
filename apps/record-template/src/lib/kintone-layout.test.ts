import { describe, expect, it } from 'vitest';
import { extractSpaceElementIds } from './kintone-layout';

describe('extractSpaceElementIds', () => {
  it('通常行とグループ内のスペース要素IDを重複なく抽出する', () => {
    const layout = [
      {
        type: 'ROW',
        fields: [
          { type: 'SINGLE_LINE_TEXT', code: 'title' },
          { type: 'SPACER', elementId: 'space_top' },
          { type: 'SPACER', elementId: '   ' },
        ],
      },
      {
        type: 'GROUP',
        code: 'grp1',
        layout: [
          {
            type: 'ROW',
            fields: [
              { type: 'SPACER', elementId: 'space_group' },
              { type: 'SPACER', elementId: 'space_top' },
            ],
          },
        ],
      },
    ];

    expect(extractSpaceElementIds(layout)).toEqual(['space_top', 'space_group']);
  });
});
