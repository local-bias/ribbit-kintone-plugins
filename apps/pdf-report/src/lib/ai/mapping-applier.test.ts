import { describe, expect, it } from 'vitest';
import { createEmptyReportTemplateDocument } from '@/schema/report-template';
import {
  applyMappingSuggestionsToDocument,
  normalizeAiMappingResponse,
  parseAiMappingJsonText,
} from './mapping-applier';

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

  it('後続の説明文に {{page}} などの波括弧や無関係な {} が含まれていても本体JSONを正確に抽出する', () => {
    const validPayload = {
      summary: '宛名のみ抽出しました',
      suggestions: [
        {
          id: 'sug_1',
          schemaName: 'customer_name',
          label: '顧客名',
          schemaType: 'text',
          pageIndex: 0,
          position: { x: 15, y: 25 },
          width: 70,
          height: 8,
          fontSize: 11,
          alignment: 'left',
          binding: {
            schemaName: 'customer_name',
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
              suffix: '',
              dateFormat: 'yyyy/MM/dd',
              pageNumberTemplate: '{{page}} / {{totalPages}}',
              arraySeparator: '、',
              attachmentIndex: 0,
            },
          },
          confidence: 'high',
          reason: '左上の宛名欄',
        },
      ],
      subtablePaginationSuggestion: null,
    };

    const raw = [
      '空のオブジェクト {} ではなく以下の提案を返します。',
      JSON.stringify(validPayload, null, 2),
      '※補足: ページ番号は {{page}} / {{totalPages}} の形式で設定可能です。',
    ].join('\n');

    const parsed = parseAiMappingJsonText(raw);
    expect(parsed.summary).toBe('宛名のみ抽出しました');
    expect(parsed.suggestions).toHaveLength(1);
    expect(parsed.suggestions[0]?.schemaName).toBe('customer_name');
  });

  it('コメント・末尾カンマ・文字列内の生改行を含むJSONを文字列リテラルを壊さずに修復パースする', () => {
    const raw = `{
      // 提案サマリー
      "summary": "請求書マッピング\nURLは https://example.com/a, } を参照",
      /* 提案一覧 */
      "suggestions": [
        {
          "id": "",
          "schemaName": "total_amount",
          "label": "合計金額",
          "schemaType": "text",
          "pageIndex": 0.4,
          "position": { "x": 120, "y": 240, },
          "width": 50,
          "height": 8,
          "fontSize": 99,
          "alignment": "right",
          "binding": {
            "schemaName": "",
            "sourceType": "field",
            "fieldCode": "合計金額",
            "subtableCode": "",
            "subtableColumnCode": "",
            "systemKey": "pageOfTotal",
            "format": {
              "kind": "number",
              "thousandsSeparator": true,
              "decimalPlaces": 2.4,
              "roundingMode": "round",
              "prefix": "¥",
              "suffix": "",
              "dateFormat": "yyyy/MM/dd",
              "pageNumberTemplate": "{{page}} / {{totalPages}}",
              "arraySeparator": "、",
              "attachmentIndex": 0,
            },
          },
          "confidence": "high",
          "reason": "右下合計欄",
        },
      ],
      "subtablePaginationSuggestion": {
        "enabled": false,
        "subtableCode": "",
        "rowsPerFirstPage": 0,
        "rowsPerContinuationPage": 0,
        "rowHeightMm": 0,
        "continuationStartYOffsetMm": 0,
      },
    }`;

    const parsed = parseAiMappingJsonText(raw);
    expect(parsed.summary).toBe('請求書マッピング\nURLは https://example.com/a, } を参照');
    expect(parsed.suggestions).toHaveLength(1);
    expect(parsed.suggestions[0]?.id).toBe('sug_1');
    expect(parsed.suggestions[0]?.pageIndex).toBe(0);
    expect(parsed.suggestions[0]?.fontSize).toBe(72);
    expect(parsed.suggestions[0]?.binding.schemaName).toBe('total_amount');
    expect(parsed.suggestions[0]?.binding.format.decimalPlaces).toBe(2);
    expect(parsed.subtablePaginationSuggestion).toBeNull();
  });

  it('途中で途切れた未閉鎖JSONでは途切れエラーを返す', () => {
    const truncated = '```json\n{"summary": "途中まで", "suggestions": [{"id": "sug_1"';
    expect(() => parseAiMappingJsonText(truncated)).toThrow(
      /途中で途切れているか、正しく閉じられていません/
    );
  });

  it('前置きテキストに /* や奇数個の " や https:// が含まれていても後続のJSON本体を抽出できる', () => {
    const validPayload = {
      summary: '前置き記号テスト',
      suggestions: [],
      subtablePaginationSuggestion: null,
    };
    const raw = `対象ファイルは invoices/*.pdf （用紙サイズ 11"）です。参照先: https://example.com/docs ${JSON.stringify(validPayload)}`;

    const parsed = parseAiMappingJsonText(raw);
    expect(parsed.summary).toBe('前置き記号テスト');
    expect(parsed.suggestions).toEqual([]);
  });

  it('前置きに {} や {{page}} があり本体JSONが途中途切れの場合も途切れエラーを優先して返す', () => {
    const raw = [
      '空の {} ではなく {{page}} 形式で設定します。',
      '{"summary": "途中まで", "suggestions": [{"id": "sug_1", "schemaName": "a"',
    ].join('\n');

    expect(() => parseAiMappingJsonText(raw)).toThrow(
      /途中で途切れているか、正しく閉じられていません/
    );
  });

  it('normalizeAiMappingResponse は空オブジェクトや空白のみの schemaName を拒否する', () => {
    expect(() => normalizeAiMappingResponse({})).toThrow(/必須のルート項目/);

    expect(() =>
      normalizeAiMappingResponse({
        summary: '空白スキーマ名',
        suggestions: [
          {
            id: 'sug_1',
            schemaName: '   ',
            label: 'テスト',
            schemaType: 'text',
            pageIndex: 0,
            position: { x: 10, y: 10 },
            width: 50,
            height: 8,
            fontSize: 10,
            alignment: 'left',
            binding: {
              schemaName: '   ',
              sourceType: 'field',
              fieldCode: '顧客名',
              subtableCode: '',
              subtableColumnCode: '',
              systemKey: 'pageOfTotal',
            },
            confidence: 'high',
            reason: '',
          },
        ],
        subtablePaginationSuggestion: null,
      })
    ).toThrow(/AIの提案フォーマットが不正です/);
  });
});
