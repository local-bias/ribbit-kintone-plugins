import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import {
  createDefaultFieldFormat,
  createEmptyReportTemplateDocument,
  SUBTABLE_ROW_NUMBER_COLUMN,
} from '@/schema/report-template';
import { buildRecordPagePlans, chunkSubtableRows } from './paginator';

describe('paginator', () => {
  it('chunkSubtableRows が1ページ目・続紙の枠数で正しく分割する', () => {
    expect(chunkSubtableRows([], { rowsPerFirstPage: 3, rowsPerContinuationPage: 5 })).toEqual([
      [],
    ]);
    expect(
      chunkSubtableRows([1, 2, 3, 4, 5, 6, 7, 8, 9], {
        rowsPerFirstPage: 2,
        rowsPerContinuationPage: 3,
      })
    ).toEqual([[1, 2], [3, 4, 5], [6, 7, 8], [9]]);
  });

  it('固定枠サブテーブル改ページで続紙PDFとY座標・ページ番号を正しく展開する', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [
        { name: 'customer', type: 'text', position: { x: 20, y: 20 }, width: 60, height: 10 },
        { name: 'item_name', type: 'text', position: { x: 20, y: 80 }, width: 80, height: 8 },
        { name: 'page_no', type: 'text', position: { x: 170, y: 280 }, width: 30, height: 8 },
      ],
    ];
    doc.bindings = [
      {
        schemaName: 'customer',
        sourceType: 'field',
        fieldCode: '顧客名',
        subtableCode: '',
        subtableColumnCode: '',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'item_name',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: '品名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'page_no',
        sourceType: 'system',
        fieldCode: '',
        subtableCode: '',
        subtableColumnCode: '',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('page-number'),
      },
    ];
    doc.subtablePagination = {
      enabled: true,
      subtableCode: '明細',
      rowsPerFirstPage: 2,
      rowsPerContinuationPage: 3,
      rowHeightMm: 10,
      continuationStartYOffsetMm: -20,
    };

    const record = {
      顧客名: { type: 'SINGLE_LINE_TEXT', value: 'テスト商事' },
      明細: {
        type: 'SUBTABLE',
        value: ['A', 'B', 'C', 'D'].map((name, idx) => ({
          id: String(idx + 1),
          value: { 品名: { type: 'SINGLE_LINE_TEXT', value: name } },
        })),
      },
    } as unknown as kintoneAPI.RecordData;

    const firstPdf = new Uint8Array([1, 2, 3]);
    const contPdf = new Uint8Array([4, 5, 6]);

    const plans = await buildRecordPagePlans({
      document: doc,
      record,
      recordId: '10',
      appId: '1',
      templateName: '請求書',
      basePdfBytes: firstPdf,
      continuationPdfBytes: contPdf,
      primaryFontName: 'JP-Gothic',
    });

    expect(plans).toHaveLength(2);
    expect(plans[0]?.template.basePdf).toStrictEqual(firstPdf);
    expect(plans[0]?.input).toMatchObject({
      customer: 'テスト商事',
      item_name__row_0: 'A',
      item_name__row_1: 'B',
      page_no: '1 / 2',
    });

    expect(plans[1]?.template.basePdf).toStrictEqual(contPdf);
    expect(plans[1]?.input).toMatchObject({
      customer: 'テスト商事',
      item_name__row_0: 'C',
      item_name__row_1: 'D',
      page_no: '2 / 2',
    });

    const page2Row0 = plans[1]?.template.schemas[0]?.find((s) => s.name === 'item_name__row_0');
    const page2Row1 = plans[1]?.template.schemas[0]?.find((s) => s.name === 'item_name__row_1');
    expect(page2Row0?.position.y).toBe(60); // 80 + (-20)
    expect(page2Row1?.position.y).toBe(70); // 80 + (-20) + 10
  });

  it('通常モード複数ページで同名 page_no が各ページごとの番号へ分離される', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [{ name: 'page_no', type: 'text', position: { x: 170, y: 280 }, width: 30, height: 8 }],
      [{ name: 'page_no', type: 'text', position: { x: 170, y: 280 }, width: 30, height: 8 }],
    ];
    doc.bindings = [
      {
        schemaName: 'page_no',
        sourceType: 'system',
        fieldCode: '',
        subtableCode: '',
        subtableColumnCode: '',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('page-number'),
      },
    ];

    const plans = await buildRecordPagePlans({
      document: doc,
      record: {} as kintoneAPI.RecordData,
      recordId: '1',
      appId: '1',
      templateName: '見積書',
      basePdfBytes: null,
      continuationPdfBytes: null,
      primaryFontName: 'JP-Gothic',
    });

    expect(plans).toHaveLength(1);
    expect(plans[0]?.input).toMatchObject({
      page_no__p1: '1 / 2',
      page_no__p2: '2 / 2',
    });
  });

  it('通し行番号(__rowNumber__)がページ跨ぎで連番になり、2つ目のサブテーブルもsubtableRepeatersで複数行展開される', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [
        { name: 'row_no', type: 'text', position: { x: 10, y: 80 }, width: 12, height: 8 },
        { name: 'item_name', type: 'text', position: { x: 25, y: 80 }, width: 60, height: 8 },
        { name: 'note_text', type: 'text', position: { x: 20, y: 200 }, width: 80, height: 8 },
      ],
    ];
    doc.bindings = [
      {
        schemaName: 'row_no',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: SUBTABLE_ROW_NUMBER_COLUMN,
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'item_name',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: '品名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'note_text',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '備考明細',
        subtableColumnCode: '内容',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];
    doc.subtablePagination = {
      enabled: true,
      subtableCode: '明細',
      rowsPerFirstPage: 2,
      rowsPerContinuationPage: 2,
      rowHeightMm: 10,
      continuationStartYOffsetMm: 0,
    };
    doc.subtableRepeaters = [{ subtableCode: '備考明細', maxRows: 2, rowHeightMm: 8 }];

    const record = {
      明細: {
        type: 'SUBTABLE',
        value: ['A', 'B', 'C'].map((v, i) => ({
          id: String(i + 1),
          value: { 品名: { type: 'SINGLE_LINE_TEXT', value: v } },
        })),
      },
      備考明細: {
        type: 'SUBTABLE',
        value: ['注記1', '注記2', '注記3'].map((v, i) => ({
          id: String(i + 1),
          value: { 内容: { type: 'SINGLE_LINE_TEXT', value: v } },
        })),
      },
    } as unknown as kintoneAPI.RecordData;

    const plans = await buildRecordPagePlans({
      document: doc,
      record,
      recordId: '1',
      appId: '1',
      templateName: '請求書',
      basePdfBytes: null,
      continuationPdfBytes: null,
      primaryFontName: 'JP-Gothic',
    });

    expect(plans).toHaveLength(2);
    expect(plans[0]?.input).toMatchObject({
      row_no__row_0: '1',
      row_no__row_1: '2',
      item_name__row_0: 'A',
      item_name__row_1: 'B',
      note_text__row_0: '注記1',
      note_text__row_1: '注記2',
    });
    // maxRows=2 のため3行目は出力されない
    expect(plans[0]?.input.note_text__row_2).toBeUndefined();
    // 2ページ目の行番号は通し連番の 3
    expect(plans[1]?.input).toMatchObject({
      row_no__row_0: '3',
      item_name__row_0: 'C',
    });
  });

  it('改ページ無効時でもsubtableRepeatersにより複数行展開される', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [{ name: 'item', type: 'text', position: { x: 20, y: 60 }, width: 60, height: 8 }],
    ];
    doc.bindings = [
      {
        schemaName: 'item',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: '品名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];
    doc.subtableRepeaters = [{ subtableCode: '明細', maxRows: 5, rowHeightMm: 9 }];

    const record = {
      明細: {
        type: 'SUBTABLE',
        value: ['X', 'Y', 'Z'].map((v, i) => ({
          id: String(i + 1),
          value: { 品名: { type: 'SINGLE_LINE_TEXT', value: v } },
        })),
      },
    } as unknown as kintoneAPI.RecordData;

    const plans = await buildRecordPagePlans({
      document: doc,
      record,
      recordId: '1',
      appId: '1',
      templateName: '納品書',
      basePdfBytes: null,
      continuationPdfBytes: null,
      primaryFontName: 'JP-Gothic',
    });

    expect(plans).toHaveLength(1);
    expect(plans[0]?.input).toMatchObject({
      item__row_0: 'X',
      item__row_1: 'Y',
      item__row_2: 'Z',
    });
    const row2 = plans[0]?.template.schemas[0]?.find((s) => s.name === 'item__row_2');
    expect(row2?.position.y).toBe(78); // 60 + 2 * 9
  });

  it('externalTableRows(関連レコード)で自動改ページ・通し行番号がサブテーブルと同様に動作する', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [
        { name: 'no', type: 'text', position: { x: 10, y: 80 }, width: 12, height: 8 },
        { name: 'title', type: 'text', position: { x: 25, y: 80 }, width: 70, height: 8 },
      ],
    ];
    doc.bindings = [
      {
        schemaName: 'no',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '関連案件',
        subtableColumnCode: SUBTABLE_ROW_NUMBER_COLUMN,
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'title',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '関連案件',
        subtableColumnCode: '案件名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];
    doc.subtablePagination = {
      enabled: true,
      subtableCode: '関連案件',
      rowsPerFirstPage: 2,
      rowsPerContinuationPage: 2,
      rowHeightMm: 10,
      continuationStartYOffsetMm: 0,
    };

    const plans = await buildRecordPagePlans({
      document: doc,
      record: {} as kintoneAPI.RecordData,
      recordId: '1',
      appId: '10',
      templateName: '案件一覧',
      basePdfBytes: null,
      continuationPdfBytes: null,
      primaryFontName: 'JP-Gothic',
      externalTableRows: {
        関連案件: [
          { 案件名: { type: 'SINGLE_LINE_TEXT', value: '案件1' } },
          { 案件名: { type: 'SINGLE_LINE_TEXT', value: '案件2' } },
          { 案件名: { type: 'SINGLE_LINE_TEXT', value: '案件3' } },
        ],
      },
    });

    expect(plans).toHaveLength(2);
    expect(plans[0]?.input).toMatchObject({
      no__row_0: '1',
      no__row_1: '2',
      title__row_0: '案件1',
      title__row_1: '案件2',
    });
    expect(plans[1]?.input).toMatchObject({
      no__row_0: '3',
      title__row_0: '案件3',
    });
  });

  it('明朝体切替等で schema の fontName が利用可能フォントに存在しない場合、primaryFontName へ安全にフォールバックする', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.schemas = [
      [
        {
          name: 'title',
          type: 'text',
          position: { x: 20, y: 20 },
          width: 80,
          height: 10,
          fontName: 'JP-Gothic',
        },
        {
          name: 'empty_font',
          type: 'text',
          position: { x: 20, y: 40 },
          width: 80,
          height: 10,
          fontName: '',
        },
        {
          name: 'items_table',
          type: 'table',
          position: { x: 20, y: 60 },
          width: 170,
          height: 50,
          fontName: 'JP-Gothic',
          headStyles: { fontName: 'JP-Gothic', fontSize: 10 },
          bodyStyles: { fontName: 'JP-Gothic', fontSize: 9 },
        },
      ],
    ];

    const plans = await buildRecordPagePlans({
      document: doc,
      record: {} as kintoneAPI.RecordData,
      recordId: '1',
      appId: '1',
      templateName: '請求書',
      basePdfBytes: null,
      continuationPdfBytes: null,
      primaryFontName: 'JP-Mincho',
      availableFontNames: new Set(['JP-Mincho']),
    });

    const schemas = plans[0]?.template.schemas[0] as unknown as Array<Record<string, unknown>>;
    expect(schemas[0]?.fontName).toBe('JP-Mincho');
    expect(schemas[1]?.fontName).toBe('JP-Mincho');
    expect(schemas[2]?.fontName).toBe('JP-Mincho');
    expect((schemas[2]?.headStyles as Record<string, unknown>)?.fontName).toBe('JP-Mincho');
    expect((schemas[2]?.bodyStyles as Record<string, unknown>)?.fontName).toBe('JP-Mincho');
  });
});
