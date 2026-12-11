import { describe, expect, it } from 'vitest';
import { createEmptyReportTemplateDocument } from '@/schema/report-template';
import { applyMappingSuggestionsToDocument, parseAiMappingJsonText } from './mapping-applier';

describe('mapping-applier', () => {
  it('コードフェンス付きJSONから提案を抽出し、選択分だけドキュメントへ反映する', () => {
    const raw = [
      '以下が提案です。',
      '```json',
      JSON.stringify({
        summary: '請求書の宛名と明細をマッピングしました',
        suggestions: [
          {
            id: 'sug_1',
            schemaName: 'customer_name',
            label: '顧客名',
            schemaType: 'text',
            pageIndex: 0,
            position: { x: 20, y: 30 },
            width: 80,
            height: 10,
            fontSize: 12,
            alignment: 'left',
            binding: {
              schemaName: 'wrong_name_will_be_normalized',
              sourceType: 'field',
              fieldCode: '顧客名',
              subtableCode: '',
              subtableColumnCode: '',
              systemKey: 'pageOfTotal',
              format: {
                kind: 'text',
                thousandsSeparator: true,
                decimalPlaces: null,
                roundingMode: 'round',
                prefix: '',
                suffix: ' 御中',
                dateFormat: 'yyyy/MM/dd',
                pageNumberTemplate: '{{page}} / {{totalPages}}',
                arraySeparator: '、',
                attachmentIndex: 0,
              },
            },
            confidence: 'high',
            reason: '左上の宛名欄に一致',
          },
          {
            id: 'sug_2',
            schemaName: 'ignored_field',
            label: '無視する項目',
            schemaType: 'text',
            pageIndex: 0,
            position: { x: 500, y: 500 },
            width: 50,
            height: 10,
            fontSize: 10,
            alignment: 'left',
            binding: {
              schemaName: 'ignored_field',
              sourceType: 'field',
              fieldCode: '備考',
              subtableCode: '',
              subtableColumnCode: '',
              systemKey: 'pageOfTotal',
              format: {
                kind: 'text',
                thousandsSeparator: true,
                decimalPlaces: null,
                roundingMode: 'round',
                prefix: '',
                suffix: '',
                dateFormat: 'yyyy/MM/dd',
                pageNumberTemplate: '{{page}} / {{totalPages}}',
                arraySeparator: '、',
                attachmentIndex: 0,
              },
            },
            confidence: 'low',
            reason: '推測',
          },
        ],
        subtablePaginationSuggestion: {
          enabled: true,
          subtableCode: '明細',
          rowsPerFirstPage: 12,
          rowsPerContinuationPage: 18,
          rowHeightMm: 7.5,
          continuationStartYOffsetMm: 0,
        },
      }),
      '```',
    ].join('\n');

    const parsed = parseAiMappingJsonText(raw);
    expect(parsed.suggestions).toHaveLength(2);
    expect(parsed.suggestions[0]?.binding.schemaName).toBe('customer_name');

    const doc = createEmptyReportTemplateDocument();
    const updated = applyMappingSuggestionsToDocument({
      document: doc,
      suggestions: parsed.suggestions,
      selectedIds: new Set(['sug_1']),
      applySubtablePagination: true,
      subtablePaginationSuggestion: parsed.subtablePaginationSuggestion,
      primaryFontName: 'JP-Gothic',
    });

    expect(updated.schemas[0]).toHaveLength(1);
    expect(updated.schemas[0]?.[0]?.name).toBe('customer_name');
    expect(updated.bindings).toHaveLength(1);
    expect(updated.bindings[0]?.fieldCode).toBe('顧客名');
    expect(updated.subtablePagination.enabled).toBe(true);
    expect(updated.subtablePagination.subtableCode).toBe('明細');
  });
});
