import {
  convertKintoneLayoutToNormalized,
  convertKintoneRecordToCanonical,
  convertKintoneViewsToNormalized,
  extractKintoneGroupLabels,
  mapKintoneFieldType,
  parseKintoneFilterToRelationFilter,
  parseKintoneSortToRelationSort,
} from '@herita/archive-core';
import {
  type NormalizedField,
  NormalizedLayoutFileSchema,
  NormalizedViewsFileSchema,
} from '@herita/archive-format';
import { describe, expect, it } from 'vitest';

describe('kintone-normalizer', () => {
  describe('mapKintoneFieldType', () => {
    it('CALC / LINK / RECORD_NUMBER を format・protocol に応じて適切な herita 型へ変換する', () => {
      expect(mapKintoneFieldType('CALC', { format: 'NUMBER' })).toBe('number');
      expect(mapKintoneFieldType('CALC', { format: 'NUMBER_DIGIT' })).toBe('number');
      expect(mapKintoneFieldType('CALC', { format: 'DATE' })).toBe('date');
      expect(mapKintoneFieldType('CALC', { format: 'DATETIME' })).toBe('datetime');
      expect(mapKintoneFieldType('CALC', { format: 'DATE_TIME' })).toBe('datetime');
      expect(mapKintoneFieldType('CALC', { format: 'TIME' })).toBe('time');
      expect(mapKintoneFieldType('CALC', { format: 'HOUR_MINUTE' })).toBe('text');
      expect(mapKintoneFieldType('CALC', { format: 'DAY_HOUR_MINUTE' })).toBe('text');
      expect(mapKintoneFieldType('CALC')).toBe('number');
      expect(mapKintoneFieldType('LINK', { protocol: 'WEB' })).toBe('link');
      expect(mapKintoneFieldType('LINK', { protocol: 'CALL' })).toBe('phone');
      expect(mapKintoneFieldType('LINK', { protocol: 'MAIL' })).toBe('email');
      expect(mapKintoneFieldType('RECORD_NUMBER')).toBe('autonumber');
      expect(mapKintoneFieldType('__ID__')).toBe('record_id');
    });

    it('未定義の型は json へフォールバックする', () => {
      expect(mapKintoneFieldType('UNKNOWN_CUSTOM_TYPE')).toBe('json');
    });
  });

  describe('convertKintoneRecordToCanonical', () => {
    it('code が空文字で name のみ持つエンティティも欠落させず name を id へフォールバックする', () => {
      const canonical = convertKintoneRecordToCanonical({
        $id: { type: '__ID__', value: '42' },
        $revision: { type: '__REVISION__', value: '5' },
        creator: { type: 'CREATOR', value: { code: '', name: '削除済みユーザー' } },
        assignees: {
          type: 'USER_SELECT',
          value: [
            { code: 'alice', name: 'Alice' },
            { code: '', name: '退職者' },
            { code: '', name: '' },
          ],
        },
        title: { type: 'SINGLE_LINE_TEXT', value: 'テスト' },
      });

      expect(canonical.recordId).toBe('42');
      expect(canonical.revision).toBe('5');
      expect(canonical.creator).toEqual({ id: '削除済みユーザー', name: '削除済みユーザー' });
      expect(canonical.fields.assignees).toEqual([
        { id: 'alice', code: 'alice', name: 'Alice' },
        { id: '退職者', name: '退職者' },
      ]);
      expect(canonical.fields.$id).toBe('42');
      expect(canonical.fields.$revision).toBeUndefined();
    });
  });

  describe('convertKintoneLayoutToNormalized', () => {
    const fields: NormalizedField[] = [
      { code: 'title', label: '案件名', type: 'text', sourceType: 'SINGLE_LINE_TEXT' },
      { code: 'memo', label: '備考', type: 'multiline_text', sourceType: 'MULTI_LINE_TEXT' },
      { code: 'rel', label: '関連', type: 'related_list', sourceType: 'REFERENCE_TABLE' },
      {
        code: 'items',
        label: '明細',
        type: 'subtable',
        sourceType: 'SUBTABLE',
        subtableFields: [
          { code: 'col_a', label: '列A', type: 'text', sourceType: 'SINGLE_LINE_TEXT' },
          { code: 'col_b', label: '列B', type: 'number', sourceType: 'NUMBER' },
        ],
      },
    ];

    it('ROW / GROUP（sourceSchemaからラベル補完） / SUBTABLE（列順displayFields反映）を変換し related_list を除外する', () => {
      const sourceSchema = {
        properties: {
          basic_group: { type: 'GROUP', code: 'basic_group', label: '基本情報' },
        },
      };

      expect(extractKintoneGroupLabels(sourceSchema)).toEqual({ basic_group: '基本情報' });

      const layout = convertKintoneLayoutToNormalized(
        'c001',
        {
          layout: [
            { type: 'ROW', fields: [{ code: 'title' }, { code: 'rel' }] },
            {
              type: 'GROUP',
              code: 'basic_group',
              layout: [{ type: 'ROW', fields: [{ code: 'memo' }] }],
            },
            {
              type: 'SUBTABLE',
              code: 'items',
              fields: [{ code: 'col_b' }, { code: 'col_a' }, { code: 'nonexistent' }],
            },
          ],
        },
        fields,
        { sourceSchema }
      );

      expect(NormalizedLayoutFileSchema.parse(layout)).toEqual(layout);
      expect(layout.sections).toEqual([
        { kind: 'row', fieldCodes: ['title'] },
        {
          kind: 'group',
          code: 'basic_group',
          label: '基本情報',
          rows: [{ fieldCodes: ['memo'] }],
        },
        { kind: 'subtable', fieldCode: 'items', displayFields: ['col_b', 'col_a'] },
      ]);
    });
  });

  describe('convertKintoneViewsToNormalized', () => {
    const fields: NormalizedField[] = [
      { code: 'title', label: '案件名', type: 'text', sourceType: 'SINGLE_LINE_TEXT' },
      { code: 'status', label: '状態', type: 'single_select', sourceType: 'DROP_DOWN' },
      { code: 'rel', label: '関連', type: 'related_list', sourceType: 'REFERENCE_TABLE' },
    ];

    it('index 順に並べて先頭に isDefault を付与し、CUSTOM ビューや related_list 列を除外し filter/sort を変換する', () => {
      const views = convertKintoneViewsToNormalized(
        'c001',
        {
          views: {
            カスタム: { id: 'v_custom', name: 'カスタム', type: 'CUSTOM', index: '0' },
            進行中: {
              id: 'v2',
              name: '進行中一覧',
              type: 'LIST',
              index: '2',
              fields: ['title', 'status', 'rel'],
              filterCond: 'status = "進行中"',
              sort: '$id desc',
            },
            全件: {
              id: 'v1',
              name: '全件一覧',
              type: 'LIST',
              index: '1',
              fields: ['title'],
            },
          },
        },
        fields
      );

      expect(NormalizedViewsFileSchema.parse(views)).toEqual(views);
      expect(views.views).toHaveLength(2);
      expect(views.views[0]).toEqual({
        id: 'v1',
        name: '全件一覧',
        kind: 'list',
        fields: ['title'],
        isDefault: true,
      });
      expect(views.views[1]).toEqual({
        id: 'v2',
        name: '進行中一覧',
        kind: 'list',
        fields: ['title', 'status'],
        filter: { op: 'eq', fieldCode: 'status', value: '進行中' },
        sourceFilter: {
          dialect: 'kintone',
          expression: 'status = "進行中"',
          evaluable: true,
        },
        sort: [{ fieldCode: '$id', direction: 'desc' }],
      });
    });
  });

  describe('parseKintoneFilterToRelationFilter', () => {
    it('and / or / 括弧 / in / not in / like / not like / 空文字比較 / 負数小数を構造化 AST に変換する', () => {
      const res = parseKintoneFilterToRelationFilter(
        '(status in ("完了", "確認済") or amount >= -12.5) and note not like "除外" and memo != "" and tag = "" and code like "ABC" and kind not in ("X")'
      );

      expect(res.sourceFilter?.evaluable).toBe(true);
      expect(res.filter).toEqual({
        op: 'and',
        conditions: [
          {
            op: 'or',
            conditions: [
              { op: 'in', fieldCode: 'status', value: ['完了', '確認済'] },
              { op: 'gte', fieldCode: 'amount', value: -12.5 },
            ],
          },
          { op: 'not_contains', fieldCode: 'note', value: '除外' },
          { op: 'is_not_empty', fieldCode: 'memo' },
          { op: 'is_empty', fieldCode: 'tag' },
          { op: 'contains', fieldCode: 'code', value: 'ABC' },
          { op: 'not_in', fieldCode: 'kind', value: ['X'] },
        ],
      });
    });

    it('TODAY() / LOGINUSER() などの動的関数は evaluable: false として理由を保持する', () => {
      const res = parseKintoneFilterToRelationFilter('due_date >= TODAY()');
      expect(res.filter).toBeUndefined();
      expect(res.sourceFilter).toEqual({
        dialect: 'kintone',
        expression: 'due_date >= TODAY()',
        evaluable: false,
        unsupportedReason: expect.stringContaining('TODAY()'),
      });
    });

    it('全角スペース区切りのクエリを正しくトークン化する', () => {
      const res = parseKintoneFilterToRelationFilter('ステータス\u3000=\u3000"有効"');
      expect(res.sourceFilter?.evaluable).toBe(true);
      expect(res.filter).toEqual({ op: 'eq', fieldCode: 'ステータス', value: '有効' });
    });
  });

  describe('parseKintoneSortToRelationSort', () => {
    it('複数ソート句で $id をそのまま保持する', () => {
      expect(parseKintoneSortToRelationSort('updated_at desc, $id asc')).toEqual([
        { fieldCode: 'updated_at', direction: 'desc' },
        { fieldCode: '$id', direction: 'asc' },
      ]);
    });
  });
});
