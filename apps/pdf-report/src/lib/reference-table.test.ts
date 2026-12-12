import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it, vi } from 'vitest';
import { summarizeKintoneFields } from '@/lib/ai/mapping-types';
import {
  createDefaultFieldFormat,
  createEmptyReportTemplateDocument,
} from '@/schema/report-template';
import {
  buildRelatedRecordsQuery,
  escapeKintoneQueryString,
  normalizeNumericKeyString,
  partitionKeysForQuery,
  resolveReferenceTablesForRecords,
} from './reference-table';

describe('reference-table', () => {
  it('escapeKintoneQueryString がバックスラッシュとダブルクォートを安全にエスケープする', () => {
    expect(escapeKintoneQueryString('A"B\\C')).toBe('A\\"B\\\\C');
  });

  it('normalizeNumericKeyString が表記ゆれを桁落ちなく正規化する', () => {
    expect(normalizeNumericKeyString('100.00')).toBe('100');
    expect(normalizeNumericKeyString('+0010.500')).toBe('10.5');
    expect(normalizeNumericKeyString('-0.00')).toBe('0');
    expect(normalizeNumericKeyString('12345678901234567890.00')).toBe('12345678901234567890');
  });

  it('buildRelatedRecordsQuery が型に応じて in / = を使い分け空白のみの filterCond/sort を無視する', () => {
    expect(
      buildRelatedRecordsQuery({
        relatedFieldCode: '顧客コード',
        keys: ['C001', 'C"002'],
        relatedFieldType: 'SINGLE_LINE_TEXT',
        filterCond: '状態 in ("有効") or 優先 = "高"',
        sort: '日付 desc',
      })
    ).toBe(
      '(顧客コード in ("C001", "C\\"002")) and (状態 in ("有効") or 優先 = "高") order by 日付 desc'
    );

    expect(
      buildRelatedRecordsQuery({
        relatedFieldCode: '作成日時',
        keys: ['2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z'],
        relatedFieldType: 'CREATED_TIME',
        filterCond: '   ',
        sort: '   ',
      })
    ).toBe('(作成日時 = "2026-12-01T00:00:00Z" or 作成日時 = "2026-12-02T00:00:00Z")');
  });

  it('partitionKeysForQuery が長大な日本語キーで URI エンコード長上限を超えないよう分割する', () => {
    const longKeys = Array.from({ length: 10 }, (_, i) => `株式会社テスト長大名称テスト案件_${i}`);
    const chunks = partitionKeysForQuery({
      keys: longKeys,
      relatedFieldCode: '会社名',
      relatedFieldType: 'SINGLE_LINE_TEXT',
      filterCond: '',
      sort: '',
      maxBatchSize: 40,
      maxEncodedLength: 400,
    });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flat()).toEqual(longKeys);
    for (const chunk of chunks) {
      const q = buildRelatedRecordsQuery({
        relatedFieldCode: '会社名',
        keys: chunk,
        relatedFieldType: 'SINGLE_LINE_TEXT',
        filterCond: '',
        sort: '',
      });
      if (chunk.length > 1) {
        expect(encodeURIComponent(q).length).toBeLessThanOrEqual(400);
      }
    }
  });

  it('テンプレートが関連レコードを使わない場合は追加APIを呼ばない', async () => {
    const doc = createEmptyReportTemplateDocument();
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
    const fetchFormFields = vi.fn();
    const fetchRecordsPage = vi.fn();

    const record = {
      明細: { type: 'SUBTABLE', value: [] },
    } as unknown as kintoneAPI.RecordData;

    const result = await resolveReferenceTablesForRecords({
      appId: '10',
      document: doc,
      records: [record],
      fetchFormFields,
      fetchRecordsPage,
    });

    expect(result).toEqual([{}]);
    expect(fetchFormFields).not.toHaveBeenCalled();
    expect(fetchRecordsPage).not.toHaveBeenCalled();
  });

  it('大文字小文字違い・数値表記ゆれ・アプリコード付きRECORD_NUMBERでも取りこぼさず紐付ける', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.bindings = [
      {
        schemaName: 'rel_text',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '関連文字列',
        subtableColumnCode: '案件名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
      {
        schemaName: 'rel_num',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '関連番号',
        subtableColumnCode: '明細名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];

    const fetchFormFields = vi.fn(async ({ app }: { app: string | number }) => {
      if (String(app) === '10') {
        return {
          properties: {
            顧客コード: { type: 'SINGLE_LINE_TEXT', code: '顧客コード', label: '顧客コード' },
            伝票番号: { type: 'RECORD_NUMBER', code: '伝票番号', label: '伝票番号' },
            関連文字列: {
              type: 'REFERENCE_TABLE',
              code: '関連文字列',
              label: '関連文字列',
              noLabel: false,
              referenceTable: {
                relatedApp: { app: '20', code: '' },
                condition: { field: '顧客コード', relatedField: '先方コード' },
                filterCond: '',
                displayFields: ['案件名', '未使用列'],
                sort: '',
                size: '10',
              },
            },
            関連番号: {
              type: 'REFERENCE_TABLE',
              code: '関連番号',
              label: '関連番号',
              noLabel: false,
              referenceTable: {
                relatedApp: { app: '30', code: '' },
                condition: { field: '伝票番号', relatedField: '親番号' },
                filterCond: '',
                displayFields: ['明細名'],
                sort: '',
                size: '10',
              },
            },
          } as unknown as Record<string, kintoneAPI.FieldProperty>,
          revision: '1',
        };
      }
      if (String(app) === '20') {
        return {
          properties: {
            先方コード: { type: 'SINGLE_LINE_TEXT', code: '先方コード', label: '先方コード' },
            案件名: { type: 'SINGLE_LINE_TEXT', code: '案件名', label: '案件名' },
          } as unknown as Record<string, kintoneAPI.FieldProperty>,
          revision: '1',
        };
      }
      return {
        properties: {
          親番号: { type: 'NUMBER', code: '親番号', label: '親番号' },
          明細名: { type: 'SINGLE_LINE_TEXT', code: '明細名', label: '明細名' },
        } as unknown as Record<string, kintoneAPI.FieldProperty>,
        revision: '1',
      };
    });

    const fetchRecordsPage = vi.fn(async ({ app }: { app: string | number }) => {
      if (String(app) === '20') {
        return {
          records: [
            {
              先方コード: { type: 'SINGLE_LINE_TEXT', value: 'ABC-01' },
              案件名: { type: 'SINGLE_LINE_TEXT', value: '大文字一致案件' },
            },
          ] as unknown as kintoneAPI.RecordData[],
          totalCount: null,
        };
      }
      return {
        records: [
          {
            親番号: { type: 'NUMBER', value: '12.00' },
            明細名: { type: 'SINGLE_LINE_TEXT', value: '数値正規化明細' },
          },
        ] as unknown as kintoneAPI.RecordData[],
        totalCount: null,
      };
    });

    const parentRecords = [
      {
        $id: { type: '__ID__', value: '12' },
        顧客コード: { type: 'SINGLE_LINE_TEXT', value: 'abc-01' },
        伝票番号: { type: 'RECORD_NUMBER', value: 'ORD-12' },
      },
    ] as unknown as kintoneAPI.RecordData[];

    const resolved = await resolveReferenceTablesForRecords({
      appId: '10',
      document: doc,
      records: parentRecords,
      fetchFormFields:
        fetchFormFields as unknown as typeof import('@konomi-app/kintone-utilities').getFormFields,
      fetchRecordsPage:
        fetchRecordsPage as unknown as typeof import('@konomi-app/kintone-utilities').getRecords,
    });

    // RECORD_NUMBER("ORD-12") に対し数値ID "12" でクエリ送信される
    expect(fetchRecordsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        app: '30',
        query: expect.stringContaining('親番号 in ("12")'),
      })
    );
    // 未使用列は fields に含めない
    expect(fetchRecordsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        app: '20',
        fields: ['先方コード', '案件名'],
      })
    );
    expect(resolved[0]?.関連文字列?.[0]?.案件名?.value).toBe('大文字一致案件');
    expect(resolved[0]?.関連番号?.[0]?.明細名?.value).toBe('数値正規化明細');
  });

  it('バッチ上限超過時は二分割リトライで飢餓を防ぎ、単独キー超過時は明示エラーを返す', async () => {
    const doc = createEmptyReportTemplateDocument();
    doc.bindings = [
      {
        schemaName: 'rel_title',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '関連案件',
        subtableColumnCode: '案件名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];

    const fetchFormFields = vi.fn(async ({ app }: { app: string | number }) => {
      if (String(app) === '10') {
        return {
          properties: {
            顧客コード: { type: 'SINGLE_LINE_TEXT', code: '顧客コード', label: '顧客コード' },
            関連案件: {
              type: 'REFERENCE_TABLE',
              code: '関連案件',
              label: '関連案件一覧',
              noLabel: false,
              referenceTable: {
                relatedApp: { app: '20', code: '' },
                condition: { field: '顧客コード', relatedField: '先方コード' },
                filterCond: '',
                displayFields: ['案件名'],
                sort: '',
                size: '10',
              },
            },
          } as unknown as Record<string, kintoneAPI.FieldProperty>,
          revision: '1',
        };
      }
      return {
        properties: {
          先方コード: { type: 'SINGLE_LINE_TEXT', code: '先方コード', label: '先方コード' },
          案件名: { type: 'SINGLE_LINE_TEXT', code: '案件名', label: '案件名' },
        } as unknown as Record<string, kintoneAPI.FieldProperty>,
        revision: '1',
      };
    });

    const allData = [
      {
        先方コード: { type: 'SINGLE_LINE_TEXT', value: 'C1' },
        案件名: { type: 'SINGLE_LINE_TEXT', value: 'C1-1' },
      },
      {
        先方コード: { type: 'SINGLE_LINE_TEXT', value: 'C1' },
        案件名: { type: 'SINGLE_LINE_TEXT', value: 'C1-2' },
      },
      {
        先方コード: { type: 'SINGLE_LINE_TEXT', value: 'C2' },
        案件名: { type: 'SINGLE_LINE_TEXT', value: 'C2-1' },
      },
      {
        先方コード: { type: 'SINGLE_LINE_TEXT', value: 'C2' },
        案件名: { type: 'SINGLE_LINE_TEXT', value: 'C2-2' },
      },
    ] as unknown as kintoneAPI.RecordData[];

    const fetchRecordsPage = vi.fn(async ({ query = '' }: { query?: string }) => {
      const limitMatch = /limit\s+(\d+)/.exec(query);
      const offsetMatch = /offset\s+(\d+)/.exec(query);
      const limit = limitMatch ? Number(limitMatch[1]) : 500;
      const offset = offsetMatch ? Number(offsetMatch[1]) : 0;
      const filtered = allData.filter((r) => {
        const v = String(r.先方コード?.value ?? '');
        return query.includes(`"${v}"`);
      });
      return { records: filtered.slice(offset, offset + limit), totalCount: null };
    });

    // バッチ上限=3, 単一上限=2: C1+C2(計4件)はバッチ超過→二分割されて C1(2件) と C2(2件) が欠損なく全件取れる
    const resolved = await resolveReferenceTablesForRecords({
      appId: '10',
      document: doc,
      records: [
        { 顧客コード: { type: 'SINGLE_LINE_TEXT', value: 'C1' } },
        { 顧客コード: { type: 'SINGLE_LINE_TEXT', value: 'C2' } },
      ] as unknown as kintoneAPI.RecordData[],
      fetchFormFields:
        fetchFormFields as unknown as typeof import('@konomi-app/kintone-utilities').getFormFields,
      fetchRecordsPage:
        fetchRecordsPage as unknown as typeof import('@konomi-app/kintone-utilities').getRecords,
      maxRecordsPerBatch: 3,
      maxRecordsPerParent: 2,
    });

    expect(resolved[0]?.関連案件?.map((r) => r.案件名?.value)).toEqual(['C1-1', 'C1-2']);
    expect(resolved[1]?.関連案件?.map((r) => r.案件名?.value)).toEqual(['C2-1', 'C2-2']);

    // 単独キー上限=1 に対し C1 は 2 件あるためサイレント欠落させず明示エラーを投げる
    await expect(
      resolveReferenceTablesForRecords({
        appId: '10',
        document: doc,
        records: [
          { 顧客コード: { type: 'SINGLE_LINE_TEXT', value: 'C1' } },
        ] as unknown as kintoneAPI.RecordData[],
        fetchFormFields:
          fetchFormFields as unknown as typeof import('@konomi-app/kintone-utilities').getFormFields,
        fetchRecordsPage:
          fetchRecordsPage as unknown as typeof import('@konomi-app/kintone-utilities').getRecords,
        maxRecordsPerParent: 1,
      })
    ).rejects.toThrow(/安全上限（1件）を超えています/);
  });

  it('summarizeKintoneFields が REFERENCE_TABLE の表示フィールドのラベルと型を解決する', () => {
    const props = {
      関連案件: {
        type: 'REFERENCE_TABLE',
        code: '関連案件',
        label: '関連案件一覧',
        noLabel: false,
        referenceTable: {
          relatedApp: { app: '20', code: '' },
          condition: { field: '顧客コード', relatedField: '先方コード' },
          filterCond: '',
          displayFields: ['案件名', '金額'],
          sort: '',
          size: '10',
        },
      },
    } as unknown as Record<string, kintoneAPI.FieldProperty>;

    const relatedMap = new Map([
      [
        '20',
        {
          properties: {
            案件名: { type: 'SINGLE_LINE_TEXT', code: '案件名', label: '案件タイトル' },
            金額: { type: 'NUMBER', code: '金額', label: '受注金額' },
          } as unknown as Record<string, kintoneAPI.FieldProperty>,
        },
      ],
    ]);

    const summaries = summarizeKintoneFields(props, relatedMap);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({
      code: '関連案件',
      label: '関連案件一覧',
      type: 'REFERENCE_TABLE',
      relatedAppId: '20',
      subtableColumns: [
        { code: '案件名', label: '案件タイトル', type: 'SINGLE_LINE_TEXT' },
        { code: '金額', label: '受注金額', type: 'NUMBER' },
      ],
    });
  });
});
