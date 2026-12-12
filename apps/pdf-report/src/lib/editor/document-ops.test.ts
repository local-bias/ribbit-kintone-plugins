import { describe, expect, it } from 'vitest';
import { createEmptyReportTemplateDocument } from '@/schema/report-template';
import {
  addItemFromPalettePayload,
  addItemsFromAcroFormFields,
  addSubtableAllColumnsRow,
  buildSampleRecordForPreview,
  deleteSchemaItemsFromDocument,
  duplicateSchemaItemsInDocument,
  ensureSubtableMultiRowConfig,
  initializeContinuationFromFirstPage,
  renameSchemaItemInDocument,
  reorderSchemaItemInDocument,
  updateSubtablePagination,
  upsertSubtableRepeater,
} from './document-ops';

const A4 = { widthMm: 210, heightMm: 297 };

describe('editor document-ops', () => {
  it('日本語フィールドコードをそのまま読みやすい要素名として保持し重複時は連番を付与する', () => {
    let doc = createEmptyReportTemplateDocument();
    const first = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'field',
        fieldCode: '顧客名',
        label: '顧客名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    doc = first.document;
    expect(first.createdName).toBe('顧客名');

    const second = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'field',
        fieldCode: '顧客名',
        label: '顧客名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    expect(second.createdName).toBe('顧客名_2');
  });

  it('極小用紙でも新規追加要素の幅・高さが用紙寸法内にクランプされる', () => {
    const smallPage = { widthMm: 50, heightMm: 50 };
    const doc = createEmptyReportTemplateDocument();
    const { document: nextDoc } = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: { kind: 'primitive', primitiveType: 'line-h' },
      page: smallPage,
      primaryFontName: 'JP-Gothic',
    });
    const line = nextDoc.schemas[0]?.[0];
    expect(line?.width).toBeLessThanOrEqual(50);
    expect((line?.position.x ?? 0) + (line?.width ?? 0)).toBeLessThanOrEqual(50);
  });

  it('続紙側で1ページ目と同名の要素をリネームしても元・新両方のバインディングが保持される', () => {
    let doc = createEmptyReportTemplateDocument();
    doc = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'field',
        fieldCode: '顧客名',
        label: '顧客名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    }).document;
    doc = initializeContinuationFromFirstPage(doc);

    const renamed = renameSchemaItemInDocument(
      doc,
      { kind: 'continuation' },
      '顧客名',
      '顧客名_続紙'
    );
    expect(renamed.ok).toBe(true);
    if (renamed.ok) {
      expect(
        renamed.document.bindings.some((b) => b.schemaName === '顧客名' && b.fieldCode === '顧客名')
      ).toBe(true);
      expect(
        renamed.document.bindings.some(
          (b) => b.schemaName === '顧客名_続紙' && b.fieldCode === '顧客名'
        )
      ).toBe(true);
    }
  });

  it('パレットから数値フィールドをドロップ配置すると右揃え＋数値書式バインディングが自動生成される', () => {
    const doc = createEmptyReportTemplateDocument();
    const { document: nextDoc, createdName } = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: { kind: 'field', fieldCode: 'total_amount', label: '合計金額', fieldType: 'NUMBER' },
      page: A4,
      primaryFontName: 'JP-Gothic',
      dropPointMm: { x: 100, y: 50 },
    });

    expect(createdName).toBe('total_amount');
    expect(nextDoc.schemas[0]).toHaveLength(1);
    expect(nextDoc.schemas[0]?.[0]).toMatchObject({
      name: 'total_amount',
      type: 'text',
      alignment: 'right',
      fontName: 'JP-Gothic',
    });
    expect(nextDoc.bindings[0]).toMatchObject({
      schemaName: 'total_amount',
      sourceType: 'field',
      fieldCode: 'total_amount',
      format: { kind: 'number' },
    });
  });

  it('要素リネーム時にバインディングの schemaName も連動更新され、重複名は拒否される', () => {
    let doc = createEmptyReportTemplateDocument();
    doc = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'field',
        fieldCode: 'customer',
        label: '顧客名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    }).document;
    doc = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: { kind: 'field', fieldCode: 'issue_date', label: '発行日', fieldType: 'DATE' },
      page: A4,
      primaryFontName: 'JP-Gothic',
    }).document;

    const dup = renameSchemaItemInDocument(
      doc,
      { kind: 'page', pageIndex: 0 },
      'customer',
      'issue_date'
    );
    expect(dup.ok).toBe(false);

    const ok = renameSchemaItemInDocument(
      doc,
      { kind: 'page', pageIndex: 0 },
      'customer',
      'client_name'
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.document.schemas[0]?.some((i) => i.name === 'client_name')).toBe(true);
      expect(ok.document.bindings.some((b) => b.schemaName === 'client_name')).toBe(true);
      expect(ok.document.bindings.some((b) => b.schemaName === 'customer')).toBe(false);
    }
  });

  it('複製・削除・重なり順・続紙初期化が整合的に動作する', () => {
    let doc = createEmptyReportTemplateDocument();
    const added = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: { kind: 'field', fieldCode: 'title', label: '件名', fieldType: 'SINGLE_LINE_TEXT' },
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    doc = added.document;

    const duplicated = duplicateSchemaItemsInDocument(
      doc,
      { kind: 'page', pageIndex: 0 },
      new Set(['title']),
      A4
    );
    expect(duplicated.createdNames).toEqual(['title_copy']);
    expect(duplicated.document.schemas[0]).toHaveLength(2);
    expect(duplicated.document.bindings).toHaveLength(2);

    const reordered = reorderSchemaItemInDocument(
      duplicated.document,
      { kind: 'page', pageIndex: 0 },
      'title',
      'front'
    );
    expect(reordered.schemas[0]?.map((i) => i.name)).toEqual(['title_copy', 'title']);

    const withCont = initializeContinuationFromFirstPage(reordered);
    expect(withCont.continuationSchemas).toHaveLength(2);

    const deleted = deleteSchemaItemsFromDocument(
      reordered,
      { kind: 'page', pageIndex: 0 },
      new Set(['title_copy'])
    );
    expect(deleted.schemas[0]?.map((i) => i.name)).toEqual(['title']);
    expect(deleted.bindings.map((b) => b.schemaName)).toEqual(['title']);
  });

  it('AcroForm フィールド群を対象ページに一括配置できる', () => {
    const doc = createEmptyReportTemplateDocument();
    const result = addItemsFromAcroFormFields({
      doc,
      acroFields: [
        {
          name: 'company',
          fieldType: 'text',
          pageIndex: 0,
          xMm: 25,
          yMm: 30,
          widthMm: 80,
          heightMm: 8,
        },
        {
          name: 'memo',
          fieldType: 'text',
          pageIndex: 1,
          xMm: 20,
          yMm: 40,
          widthMm: 100,
          heightMm: 20,
        },
      ],
      primaryFontName: 'JP-Gothic',
    });

    expect(result.createdNames).toEqual(['company', 'memo']);
    expect(result.document.schemas).toHaveLength(2);
    expect(result.document.schemas[0]?.[0]?.position).toEqual({ x: 25, y: 30 });
    expect(result.document.schemas[1]?.[0]?.position).toEqual({ x: 20, y: 40 });
  });

  it('buildSampleRecordForPreview が通常フィールドとサブテーブル3行のサンプルを生成する', () => {
    const record = buildSampleRecordForPreview([
      { code: 'customer', label: '顧客名', type: 'SINGLE_LINE_TEXT' },
      { code: 'amount', label: '金額', type: 'NUMBER' },
      {
        code: 'items',
        label: '明細',
        type: 'SUBTABLE',
        subtableColumns: [
          { code: 'item_name', label: '品名', type: 'SINGLE_LINE_TEXT' },
          { code: 'price', label: '単価', type: 'NUMBER' },
        ],
      },
    ]);

    expect(record.amount?.value).toBe('128000');
    expect(record.items?.type).toBe('SUBTABLE');
    if (record.items?.type === 'SUBTABLE') {
      expect(record.items.value).toHaveLength(3);
    }
  });

  it('サブテーブル列を配置すると1つ目は自動改ページ、2つ目はリピーターが自動構成される', () => {
    let doc = createEmptyReportTemplateDocument();
    const first = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'subtable-column',
        subtableCode: '明細',
        columnCode: '品名',
        label: '品名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    expect(first.autoConfiguredSubtable).toBe('pagination');
    expect(first.document.subtablePagination.enabled).toBe(true);
    expect(first.document.subtablePagination.subtableCode).toBe('明細');

    doc = first.document;
    const second = addItemFromPalettePayload({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      payload: {
        kind: 'subtable-column',
        subtableCode: '備品一覧',
        columnCode: '名称',
        label: '名称',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    expect(second.autoConfiguredSubtable).toBe('repeater');
    expect(second.document.subtableRepeaters).toEqual([
      { subtableCode: '備品一覧', maxRows: 5, rowHeightMm: 8 },
    ]);
  });

  it('addSubtableAllColumnsRow が全列を用紙幅内に横並び一括配置し改ページ確認用サンプル行数も連動する', () => {
    const doc = createEmptyReportTemplateDocument();
    const result = addSubtableAllColumnsRow({
      doc,
      target: { kind: 'page', pageIndex: 0 },
      subtableCode: '明細',
      columns: [
        { code: '品名', label: '品名', type: 'SINGLE_LINE_TEXT' },
        { code: '数量', label: '数量', type: 'NUMBER' },
        { code: '金額', label: '金額', type: 'NUMBER' },
      ],
      page: A4,
      primaryFontName: 'JP-Gothic',
    });

    expect(result.createdNames).toEqual(['明細_品名', '明細_数量', '明細_金額']);
    const items = result.document.schemas[0] ?? [];
    expect(items).toHaveLength(3);
    // 全列同じ Y 座標で左から右へ重ならず配置
    expect(new Set(items.map((i) => i.position.y)).size).toBe(1);
    expect((items[0]?.position.x ?? 0) + (items[0]?.width ?? 0)).toBeLessThan(
      items[1]?.position.x ?? 0
    );
    expect((items[2]?.position.x ?? 0) + (items[2]?.width ?? 0)).toBeLessThanOrEqual(A4.widthMm);

    // テストプレビュー用サンプルは 1頁目上限(10) + 2 = 12 行生成される
    const sample = buildSampleRecordForPreview(
      [
        {
          code: '明細',
          label: '明細',
          type: 'SUBTABLE',
          subtableColumns: [{ code: '品名', label: '品名', type: 'SINGLE_LINE_TEXT' }],
        },
      ],
      result.document
    );
    expect(sample.明細?.type).toBe('SUBTABLE');
    if (sample.明細?.type === 'SUBTABLE') {
      expect(sample.明細.value).toHaveLength(12);
    }
  });

  it('大量列(30列)や極小用紙でもaddSubtableAllColumnsRowが用紙幅内に収め、2つ目のサブテーブルは重ならない', () => {
    const manyCols = Array.from({ length: 30 }, (_, i) => ({
      code: `col_${i + 1}`,
      label: `列${i + 1}`,
      type: 'SINGLE_LINE_TEXT',
    }));

    const a4Result = addSubtableAllColumnsRow({
      doc: createEmptyReportTemplateDocument(),
      target: { kind: 'page', pageIndex: 0 },
      subtableCode: '大量明細',
      columns: manyCols,
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    const a4Items = a4Result.document.schemas[0] ?? [];
    expect(a4Items).toHaveLength(30);
    for (const item of a4Items) {
      expect(item.position.x).toBeGreaterThanOrEqual(0);
      expect(item.position.x + item.width).toBeLessThanOrEqual(A4.widthMm + 0.01);
    }

    // 極小用紙(50x50mm)でも全30列が折り返して用紙内に収まる
    const tinyPage = { widthMm: 50, heightMm: 50 };
    const tinyResult = addSubtableAllColumnsRow({
      doc: createEmptyReportTemplateDocument(),
      target: { kind: 'page', pageIndex: 0 },
      subtableCode: '大量明細',
      columns: manyCols,
      page: tinyPage,
      primaryFontName: 'JP-Gothic',
    });
    for (const item of tinyResult.document.schemas[0] ?? []) {
      expect(item.position.x).toBeGreaterThanOrEqual(0);
      expect(item.position.x + item.width).toBeLessThanOrEqual(tinyPage.widthMm + 0.01);
      expect(item.position.y + item.height).toBeLessThanOrEqual(tinyPage.heightMm + 0.01);
    }

    // 2つ目のサブテーブル一括配置時は1つ目の下にずれる
    const secondResult = addSubtableAllColumnsRow({
      doc: a4Result.document,
      target: { kind: 'page', pageIndex: 0 },
      subtableCode: '第2明細',
      columns: [{ code: '備考', label: '備考', type: 'SINGLE_LINE_TEXT' }],
      page: A4,
      primaryFontName: 'JP-Gothic',
    });
    const firstY = a4Items[0]?.position.y ?? 0;
    const secondItem = secondResult.document.schemas[0]?.find((i) => i.name === '第2明細_備考');
    expect(secondItem?.position.y).toBeGreaterThan(firstY);
  });

  it('複数ページの2ページ目配置では自動改ページをONにせずリピーター登録し、二重登録も防止する', () => {
    // 2ページ構成ドキュメント
    const multiPageDoc = createEmptyReportTemplateDocument();
    multiPageDoc.schemas = [[], []];
    const placedOnP2 = addItemFromPalettePayload({
      doc: multiPageDoc,
      target: { kind: 'page', pageIndex: 1 },
      payload: {
        kind: 'subtable-column',
        subtableCode: '明細',
        columnCode: '品名',
        label: '品名',
        fieldType: 'SINGLE_LINE_TEXT',
      },
      page: A4,
      primaryFontName: 'JP-Gothic',
      totalPages: 2,
    });
    expect(placedOnP2.autoConfiguredSubtable).toBe('repeater');
    expect(placedOnP2.document.subtablePagination.enabled).toBe(false);
    expect(placedOnP2.document.subtableRepeaters).toEqual([
      { subtableCode: '明細', maxRows: 5, rowHeightMm: 8 },
    ]);

    // 既にリピーター登録済みのサブテーブルを再配置しても改ページへ上書きされない
    const docWithRepeater = upsertSubtableRepeater(createEmptyReportTemplateDocument(), {
      subtableCode: '明細',
      maxRows: 6,
      rowHeightMm: 9,
    });
    const ensured = ensureSubtableMultiRowConfig(docWithRepeater, '明細');
    expect(ensured.autoConfigured).toBeNull();
    expect(ensured.document.subtablePagination.enabled).toBe(false);

    // updateSubtablePagination で同じサブテーブルを改ページ対象にするとリピーターから自動除外
    const switched = updateSubtablePagination(docWithRepeater, {
      enabled: true,
      subtableCode: '明細',
    });
    expect(switched.subtableRepeaters).toEqual([]);
  });
});
