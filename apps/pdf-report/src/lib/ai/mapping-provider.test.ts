import { APICallError, Output } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { executeMappingGeneration } from './mapping-provider';
import { AiMappingStructuredOutputSchema } from './mapping-types';

const createValidSuggestionPayload = () => ({
  summary: '請求書の宛名と日付を提案しました',
  suggestions: [
    {
      id: 'sug_1',
      schemaName: 'customer_name',
      label: '顧客名',
      schemaType: 'text' as const,
      pageIndex: 0,
      position: { x: 20, y: 30 },
      width: 80,
      height: 10,
      fontSize: 12,
      alignment: 'left' as const,
      binding: {
        schemaName: 'customer_name',
        sourceType: 'field' as const,
        fieldCode: '顧客名',
        subtableCode: '',
        subtableColumnCode: '',
        systemKey: 'pageOfTotal' as const,
        format: {
          kind: 'text' as const,
          thousandsSeparator: true,
          decimalPlaces: null,
          roundingMode: 'round' as const,
          prefix: '',
          suffix: ' 御中',
          dateFormat: 'yyyy/MM/dd' as const,
          pageNumberTemplate: '{{page}} / {{totalPages}}',
          arraySeparator: '、',
          attachmentIndex: 0,
        },
      },
      confidence: 'high' as const,
      reason: '左上の宛名欄に一致',
    },
  ],
  subtablePaginationSuggestion: null,
});

const createUsage = () => ({
  inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 200, text: 200, reasoning: 0 },
});

describe('mapping-provider', () => {
  it('AiMappingStructuredOutputSchema が OpenAI strict mode 互換の JSON Schema を生成する', async () => {
    const out = Output.object({
      schema: AiMappingStructuredOutputSchema,
      name: 'pdf_mapping_suggestions',
    });
    const responseFormat = await out.responseFormat;
    expect(responseFormat?.type).toBe('json');
    if (responseFormat?.type !== 'json') {
      throw new Error('Expected json responseFormat');
    }
    expect(responseFormat.schema).toBeDefined();

    const serialized = JSON.stringify(responseFormat.schema);
    for (const forbidden of [
      '"default"',
      '"minLength"',
      '"maxLength"',
      '"minimum"',
      '"maximum"',
      '"exclusiveMinimum"',
      '"exclusiveMaximum"',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }

    // すべての object ノードが additionalProperties: false かつ全キーを required に含むこと
    const assertStrictObjects = (node: unknown, path: string): void => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (let index = 0; index < node.length; index += 1) {
          assertStrictObjects(node[index], `${path}[${index}]`);
        }
        return;
      }
      const record = node as Record<string, unknown>;
      if (record.type === 'object' && record.properties && typeof record.properties === 'object') {
        expect(record.additionalProperties, `${path}.additionalProperties`).toBe(false);
        const propKeys = Object.keys(record.properties as Record<string, unknown>).sort();
        const requiredKeys = Array.isArray(record.required)
          ? [...(record.required as string[])].sort()
          : [];
        expect(requiredKeys, `${path}.required`).toEqual(propKeys);
      }
      for (const [key, value] of Object.entries(record)) {
        assertStrictObjects(value, `${path}.${key}`);
      }
    };

    assertStrictObjects(responseFormat.schema, 'root');
  });

  it('Structured Output (responseFormat: json) で生成された応答を正規化して返す', async () => {
    const payload = createValidSuggestionPayload();
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: createUsage(),
        warnings: [],
      }),
    });

    const result = await executeMappingGeneration({
      model,
      content: [{ type: 'text', text: 'テスト入力' }],
    });

    expect(model.doGenerateCalls).toHaveLength(1);
    expect(model.doGenerateCalls[0]?.responseFormat?.type).toBe('json');
    expect(result.summary).toBe('請求書の宛名と日付を提案しました');
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]?.binding.fieldCode).toBe('顧客名');
  });

  it('NoObjectGeneratedError になってもコードフェンスや末尾カンマ付きテキストから救済パースできる', async () => {
    const fencedWithTrailingComma = [
      '以下がマッピング提案です。',
      '```json',
      JSON.stringify(createValidSuggestionPayload(), null, 2).replace(
        '"attachmentIndex": 0',
        '"attachmentIndex": 0,'
      ),
      '```',
      '※補足: {{page}} / {{totalPages}} を使っています。',
    ].join('\n');

    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: fencedWithTrailingComma }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: createUsage(),
        warnings: [],
      }),
    });

    const result = await executeMappingGeneration({
      model,
      content: [{ type: 'text', text: 'テスト入力' }],
    });

    expect(model.doGenerateCalls).toHaveLength(1);
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]?.schemaName).toBe('customer_name');
  });

  it('finishReason が length で途切れた場合（空テキスト含む）はトークン上限エラーを返す', async () => {
    const modelPartial = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: 'text', text: '{"summary":"途中","suggestions":[{"id":"sug_1"' }],
        finishReason: { unified: 'length', raw: 'max_output_tokens' },
        usage: createUsage(),
        warnings: [],
      }),
    });

    await expect(
      executeMappingGeneration({
        model: modelPartial,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/最大出力トークン数に達して途中で途切れました/);

    const modelEmptyLength = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [],
        finishReason: { unified: 'length', raw: 'max_output_tokens' },
        usage: createUsage(),
        warnings: [],
      }),
    });

    await expect(
      executeMappingGeneration({
        model: modelEmptyLength,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/最大出力トークン数に達して途中で途切れました/);
  });

  it('content-filter 等で出力が空になった場合は日本語の空応答エラーを返す', async () => {
    const modelEmpty = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [],
        finishReason: { unified: 'content-filter', raw: 'safety' },
        usage: createUsage(),
        warnings: [],
      }),
    });

    await expect(
      executeMappingGeneration({
        model: modelEmpty,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/AIの応答が空でした/);
  });

  it('Google / Anthropic / HTTP 422 での Structured Output 非対応エラーも1回フォールバックする', async () => {
    const payload = createValidSuggestionPayload();
    const cases = [
      { statusCode: 400, message: 'Invalid argument: responseJsonSchema is not supported' },
      { statusCode: 400, message: 'output_config is not supported for this model' },
      { statusCode: 422, message: 'Unprocessable Entity: response_format json_object unsupported' },
    ];

    for (const testCase of cases) {
      let calls = 0;
      const model = new MockLanguageModelV4({
        doGenerate: async (options) => {
          calls += 1;
          if (calls === 1) {
            expect(options.responseFormat?.type).toBe('json');
            throw new APICallError({
              message: testCase.message,
              url: 'https://example.invalid/v1/generate',
              requestBodyValues: {},
              statusCode: testCase.statusCode,
            });
          }
          expect(options.responseFormat).toBeUndefined();
          return {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            finishReason: { unified: 'stop', raw: 'stop' },
            usage: createUsage(),
            warnings: [],
          };
        },
      });

      const result = await executeMappingGeneration({
        model,
        content: [{ type: 'text', text: 'テスト入力' }],
      });
      expect(calls).toBe(2);
      expect(result.suggestions).toHaveLength(1);
    }
  });

  it('フォールバック先でも finishReason が length ならトークン上限エラーを返す', async () => {
    let calls = 0;
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        calls += 1;
        if (calls === 1) {
          throw new APICallError({
            message: 'response_format is not supported',
            url: 'https://example.invalid/v1/chat/completions',
            requestBodyValues: {},
            statusCode: 400,
          });
        }
        return {
          content: [{ type: 'text', text: '{"summary":"途中"' }],
          finishReason: { unified: 'length', raw: 'length' },
          usage: createUsage(),
          warnings: [],
        };
      },
    });

    await expect(
      executeMappingGeneration({
        model,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/最大出力トークン数に達して途中で途切れました/);
    expect(calls).toBe(2);
  });

  it('abortSignal 中断時（初回・フォールバック時）は中断エラーをラップせずそのまま再スローする', async () => {
    const controller1 = new AbortController();
    const abortReason1 = new DOMException('Aborted first', 'AbortError');
    const model1 = new MockLanguageModelV4({
      doGenerate: async () => {
        controller1.abort(abortReason1);
        throw abortReason1;
      },
    });

    await expect(
      executeMappingGeneration({
        model: model1,
        content: [{ type: 'text', text: 'テスト入力' }],
        signal: controller1.signal,
      })
    ).rejects.toBe(abortReason1);

    const controller2 = new AbortController();
    const abortReason2 = new DOMException('Aborted fallback', 'AbortError');
    let calls = 0;
    const model2 = new MockLanguageModelV4({
      doGenerate: async () => {
        calls += 1;
        if (calls === 1) {
          throw new APICallError({
            message: 'response_format is not supported',
            url: 'https://example.invalid/v1/chat/completions',
            requestBodyValues: {},
            statusCode: 400,
          });
        }
        controller2.abort(abortReason2);
        throw abortReason2;
      },
    });

    await expect(
      executeMappingGeneration({
        model: model2,
        content: [{ type: 'text', text: 'テスト入力' }],
        signal: controller2.signal,
      })
    ).rejects.toBe(abortReason2);
    expect(calls).toBe(2);
  });

  it('response_format 非対応の HTTP 400 の場合のみ通常テキスト生成へ1回フォールバックする', async () => {
    const payload = createValidSuggestionPayload();
    let callCount = 0;

    const model = new MockLanguageModelV4({
      doGenerate: async (options) => {
        callCount += 1;
        if (callCount === 1) {
          expect(options.responseFormat?.type).toBe('json');
          throw new APICallError({
            message: 'response_format json_schema is not supported by this model',
            url: 'https://example.invalid/v1/chat/completions',
            requestBodyValues: {},
            statusCode: 400,
            responseBody: '{"error":{"message":"json_schema is not supported"}}',
          });
        }
        expect(options.responseFormat).toBeUndefined();
        return {
          content: [{ type: 'text', text: `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\`` }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage: createUsage(),
          warnings: [],
        };
      },
    });

    const result = await executeMappingGeneration({
      model,
      content: [{ type: 'text', text: 'テスト入力' }],
    });

    expect(callCount).toBe(2);
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]?.schemaName).toBe('customer_name');
  });

  it('認証エラー (401) や無関係な 400 エラーではフォールバック再送しない', async () => {
    const model401 = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new APICallError({
          message: 'Incorrect API key provided',
          url: 'https://api.openai.com/v1/responses',
          requestBodyValues: {},
          statusCode: 401,
        });
      },
    });

    await expect(
      executeMappingGeneration({
        model: model401,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/認証に失敗しました（HTTP 401）/);
    expect(model401.doGenerateCalls).toHaveLength(1);

    const model400Other = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new APICallError({
          message: 'Invalid image size',
          url: 'https://api.openai.com/v1/responses',
          requestBodyValues: {},
          statusCode: 400,
        });
      },
    });

    await expect(
      executeMappingGeneration({
        model: model400Other,
        content: [{ type: 'text', text: 'テスト入力' }],
      })
    ).rejects.toThrow(/AI APIエラー（HTTP 400）/);
    expect(model400Other.doGenerateCalls).toHaveLength(1);
  });
});
