import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import {
  createDefaultFieldFormat,
  createEmptyReportTemplateDocument,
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
});
