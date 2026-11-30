import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { write } from 'xlsx-js-style';
import { getNewCondition } from '@/lib/plugin-config';
import { buildWorkbook, type ViewList } from './workbook';

const baseProperties: kintoneAPI.FieldProperties = {
  title: {
    type: 'SINGLE_LINE_TEXT',
    code: 'title',
    label: '案件名',
  },
  assignee: {
    type: 'USER_SELECT',
    code: 'assignee',
    label: '担当者',
  },
  salesDate: {
    type: 'DATE',
    code: 'salesDate',
    label: '売上日',
  },
  status: {
    type: 'STATUS',
    code: 'status',
    label: 'ステータス',
    enabled: true,
  },
  items: {
    type: 'SUBTABLE',
    code: 'items',
    label: '明細',
    fields: {
      itemName: { type: 'SINGLE_LINE_TEXT', code: 'itemName', label: '品名' },
      qty: { type: 'NUMBER', code: 'qty', label: '数量' },
    },
  },
} as unknown as kintoneAPI.FieldProperties;

const baseViews: ViewList = {
  list1: {
    id: '100',
    type: 'LIST',
    name: '一覧1',
    fields: ['title', 'assignee', 'salesDate', 'status'],
  } as unknown as kintoneAPI.view.Response,
};

const baseLayout = [
  {
    type: 'SUBTABLE',
    code: 'items',
    fields: [{ code: 'itemName' }, { code: 'qty' }],
  },
] as unknown as kintoneAPI.Layout;

const sampleRecords: kintoneAPI.RecordData[] = [
  {
    $id: { type: '__ID__', value: '1' },
    title: { type: 'SINGLE_LINE_TEXT', value: '案件A' },
    assignee: {
      type: 'USER_SELECT',
      value: [
        { code: 'sato', name: '佐藤' },
        { code: 'tanaka', name: '田中' },
      ],
    },
    salesDate: { type: 'DATE', value: '2025-04-10' },
    status: { type: 'STATUS', value: '進行中' },
    items: {
      type: 'SUBTABLE',
      value: [
        {
          id: 'r1',
          value: {
            itemName: { type: 'SINGLE_LINE_TEXT', value: '商品X' },
            qty: { type: 'NUMBER', value: '2' },
          },
        },
        {
          id: 'r2',
          value: {
            itemName: { type: 'SINGLE_LINE_TEXT', value: '商品Y' },
            qty: { type: 'NUMBER', value: '3' },
          },
        },
      ],
    },
  },
  {
    $id: { type: '__ID__', value: '2' },
    title: { type: 'SINGLE_LINE_TEXT', value: '案件B' },
    assignee: {
      type: 'USER_SELECT',
      value: [{ code: 'tanaka', name: '田中' }],
    },
    salesDate: { type: 'DATE', value: '2025-05-02' },
    status: { type: 'STATUS', value: '完了' },
    items: {
      type: 'SUBTABLE',
      value: [
        {
          id: 'r3',
          value: {
            itemName: { type: 'SINGLE_LINE_TEXT', value: '商品Z' },
            qty: { type: 'NUMBER', value: '1' },
          },
        },
      ],
    },
  },
  {
    $id: { type: '__ID__', value: '3' },
    title: { type: 'SINGLE_LINE_TEXT', value: '案件C' },
    assignee: {
      type: 'USER_SELECT',
      value: [],
    },
    salesDate: { type: 'DATE', value: '' },
    status: { type: 'STATUS', value: '完了' },
    items: {
      type: 'SUBTABLE',
      value: [],
    },
  },
] as unknown as kintoneAPI.RecordData[];

describe('buildWorkbook', () => {
  it('builds a single-sheet workbook when sheetSplitEnabled is false', () => {
    const condition = getNewCondition();
    condition.sheetName = '{appName}';

    const { workbook, sheetNames } = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['案件管理']);
    assert.deepEqual(workbook.SheetNames, ['案件管理']);
    assert.equal(workbook.Sheets['案件管理']?.A1?.v, '案件名');
    assert.equal(workbook.Sheets['案件管理']?.A2?.v, '案件A');
    assert.equal(workbook.Sheets['案件管理']?.A4?.v, '案件C');
  });

  it('splits workbook into sheets per USER_SELECT assignee with optional summary sheet', () => {
    const condition = {
      ...getNewCondition(),
      sheetName: '全件',
      sheetSplitEnabled: true,
      sheetSplitFieldCode: 'assignee',
      sheetSplitMultiValueMode: 'split' as const,
      sheetSplitSortOrder: 'asc' as const,
      sheetSplitEmptyLabel: '担当なし',
      sheetSplitIncludeAllSheet: true,
    };

    const { workbook, sheetNames } = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['全件', '佐藤', '田中', '担当なし']);
    assert.deepEqual(workbook.SheetNames, ['全件', '佐藤', '田中', '担当なし']);

    // 全件 sheet has all 3 records
    assert.equal(workbook.Sheets['全件']?.A2?.v, '案件A');
    assert.equal(workbook.Sheets['全件']?.A3?.v, '案件B');
    assert.equal(workbook.Sheets['全件']?.A4?.v, '案件C');

    // 佐藤 sheet has 案件A only
    assert.equal(workbook.Sheets['佐藤']?.A2?.v, '案件A');
    assert.equal(workbook.Sheets['佐藤']?.A3, undefined);

    // 田中 sheet has 案件A and 案件B
    assert.equal(workbook.Sheets['田中']?.A2?.v, '案件A');
    assert.equal(workbook.Sheets['田中']?.A3?.v, '案件B');

    // 担当なし sheet has 案件C
    assert.equal(workbook.Sheets['担当なし']?.A2?.v, '案件C');

    // Actual xlsx binary serialization succeeds without errors
    const buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    assert.ok(buffer.length > 0);
  });

  it('deduplicates sheet name when summary sheet collides with a split group label', () => {
    const condition = {
      ...getNewCondition(),
      sheetName: '完了',
      sheetSplitEnabled: true,
      sheetSplitFieldCode: 'status',
      sheetSplitSortOrder: 'asc' as const,
      sheetSplitIncludeAllSheet: true,
    };

    const { workbook, sheetNames } = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['完了', '完了_2', '進行中']);
    assert.deepEqual(workbook.SheetNames, ['完了', '完了_2', '進行中']);
    const buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    assert.ok(buffer.length > 0);
  });

  it('splits by yearMonth even when the split key field is excluded from exported columns', () => {
    const condition = {
      ...getNewCondition(),
      targetFieldsEnabled: true,
      targetFields: [{ id: 'f1', fieldCode: 'title' }],
      sheetSplitEnabled: true,
      sheetSplitFieldCode: 'salesDate',
      sheetSplitDateUnit: 'yearMonth' as const,
      sheetSplitSortOrder: 'desc' as const,
      sheetSplitEmptyLabel: '未設定',
    };

    const { workbook, sheetNames } = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['2025-05', '2025-04', '未設定']);
    assert.equal(workbook.Sheets['2025-05']?.A1?.v, '案件名');
    assert.equal(workbook.Sheets['2025-05']?.A2?.v, '案件B');
    assert.equal(workbook.Sheets['2025-04']?.A2?.v, '案件A');
    assert.equal(workbook.Sheets['未設定']?.A2?.v, '案件C');
  });

  it('preserves subtable layout and cell merges across split sheets', () => {
    const condition = {
      ...getNewCondition(),
      union: true,
      targetFieldsEnabled: true,
      targetFields: [
        { id: 'f1', fieldCode: 'title' },
        { id: 'f2', fieldCode: 'items' },
      ],
      sheetSplitEnabled: true,
      sheetSplitFieldCode: 'status',
      sheetSplitSortOrder: 'appearance' as const,
    };

    const { workbook, sheetNames } = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['進行中', '完了']);
    const inProgress = workbook.Sheets['進行中'];
    assert.ok(inProgress);
    // 2 header rows + 2 subtable rows for 案件A
    assert.equal(inProgress.A1?.v, '案件名');
    assert.equal(inProgress.B1?.v, '明細');
    assert.equal(inProgress.B2?.v, '品名');
    assert.equal(inProgress.C2?.v, '数量');
    assert.equal(inProgress.A3?.v, '案件A');
    assert.equal(inProgress.B3?.v, '商品X');
    assert.equal(inProgress.B4?.v, '商品Y');

    const buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    assert.ok(buffer.length > 0);
  });

  it('falls back to single-sheet export if split field is empty or missing', () => {
    const emptyFieldCondition = {
      ...getNewCondition(),
      sheetName: '一覧',
      sheetSplitEnabled: true,
      sheetSplitFieldCode: '',
    };

    const res1 = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition: emptyFieldCondition,
    });
    assert.deepEqual(res1.sheetNames, ['一覧']);

    const missingFieldCondition = {
      ...emptyFieldCondition,
      sheetSplitFieldCode: 'deleted_field',
    };
    const res2 = buildWorkbook({
      records: sampleRecords,
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition: missingFieldCondition,
    });
    assert.deepEqual(res2.sheetNames, ['一覧']);
  });

  it('returns a valid serializable single-sheet workbook when records are empty even with split enabled', () => {
    const condition = {
      ...getNewCondition(),
      sheetName: '一覧',
      sheetSplitEnabled: true,
      sheetSplitFieldCode: 'status',
      sheetSplitIncludeAllSheet: false,
    };

    const { workbook, sheetNames } = buildWorkbook({
      records: [],
      views: baseViews,
      properties: baseProperties,
      layout: baseLayout,
      viewId: '100',
      appName: '案件管理',
      appId: 42,
      condition,
    });

    assert.deepEqual(sheetNames, ['一覧']);
    const buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    assert.ok(buffer.length > 0);
  });
});
