import {
  APICallError,
  generateText,
  type LanguageModel,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  RetryError,
  type UserContent,
} from 'ai';
import { PLUGIN_ID } from '@/lib/global';
import type { AiCommonConfig } from '@/schema/plugin-config';
import {
  buildProxyEndpoint,
  normalizeProviderSettings,
  OPENROUTER_BASE_URL,
  PROXY_MANAGED_API_KEY,
  type ProviderSettings,
} from './endpoint';
import { normalizeAiMappingResponse, parseAiMappingJsonText } from './mapping-applier';
import {
  type AiMappingProvider,
  type AiMappingRequest,
  type AiMappingResponse,
  AiMappingStructuredOutputSchema,
} from './mapping-types';
import {
  createKintoneProxyTransport,
  createRestrictedProxyFetch,
  ProxyFetchError,
  sanitizeErrorDetail,
} from './proxy-fetch';

const SYSTEM_PROMPT = `あなたは kintone 帳票PDF出力プラグイン（pdfme ベース）のレイアウト＆フィールドマッピング設計アシスタントです。
入力として与えられる「ベースPDFのページ寸法(mm)・AcroForm欄・ページ画像（提供時）」と「kintoneアプリのフィールド定義一覧」を分析し、
どの位置（左上原点・単位mm）にどの kintone フィールド（またはサブテーブル列・ページ番号等のシステム値）を配置すべきか提案してください。

必ず次の JSON 形式**のみ**を返してください（説明文やマークダウンの前後テキストは不要）:
{
  "summary": "提案の概要を日本語で簡潔に記述",
  "suggestions": [
    {
      "id": "一意なID (例: sug_1)",
      "schemaName": "英数字とアンダースコアの一意名 (例: customer_name)",
      "label": "画面表示用の日本語ラベル (例: 顧客名)",
      "schemaType": "text または image",
      "pageIndex": 0,
      "position": { "x": 20, "y": 35 },
      "width": 70,
      "height": 8,
      "fontSize": 10,
      "alignment": "left | center | right",
      "binding": {
        "schemaName": "上のschemaNameと一致",
        "sourceType": "field | subtable-column | system",
        "fieldCode": "通常フィールドのコード (field時)",
        "subtableCode": "サブテーブルまたは関連レコード一覧のフィールドコード (subtable-column時)",
        "subtableColumnCode": "サブテーブル内列コードまたは関連レコード一覧のsubtableColumns内列コード (subtable-column時)",
        "systemKey": "page | totalPages | pageOfTotal | today | now | recordId | appId | templateName",
        "format": {
          "kind": "text | number | date | datetime | image | page-number",
          "thousandsSeparator": true,
          "decimalPlaces": null,
          "roundingMode": "round",
          "prefix": "",
          "suffix": "",
          "dateFormat": "yyyy/MM/dd",
          "pageNumberTemplate": "{{page}} / {{totalPages}}",
          "arraySeparator": "、",
          "attachmentIndex": 0
        }
      },
      "confidence": "high | medium | low",
      "reason": "配置・対応付けの根拠を短く記述"
    }
  ],
  "subtablePaginationSuggestion": {
    "enabled": true,
    "subtableCode": "明細サブテーブルコード",
    "rowsPerFirstPage": 10,
    "rowsPerContinuationPage": 15,
    "rowHeightMm": 8,
    "continuationStartYOffsetMm": 0
  }
}

重要な制約:
- 出力は必ず RFC 8259 準拠の有効な JSON オブジェクトのみとし、コメントや末尾カンマを含めないでください。
- サブテーブルまたは関連レコード一覧の改ページ設定が不要な場合は、"subtablePaginationSuggestion" に null を設定してください。
- 座標系はすべて左上原点(0, 0)、単位はミリメートル(mm)です。ページ寸法内に確実に収めてください。
- フィールドコードは与えられた kintone フィールド一覧に実際に存在するコードのみを使用してください。
- 金額・数量など数値系は format.kind="number"・alignment="right"、日付系は format.kind="date"、添付ファイル画像(FILE)は schemaType="image" かつ format.kind="image" にしてください。
- サブテーブル（type="SUBTABLE"）または関連レコード一覧（type="REFERENCE_TABLE"）がある場合は、1行目のセル位置に subtable-column 要素を並べ（subtableCode に対象フィールドコード、subtableColumnCode に subtableColumns 内の列コードを指定）、行の高さと1ページの行数を subtablePaginationSuggestion に設定してください。
- AcroForm欄が存在する場合は、その正確な座標(xMm, yMm, widthMm, heightMm)を最優先で活用してください。`;

const buildUserPromptText = (request: AiMappingRequest): string => {
  const pdfContext = request.analyzedPdf
    ? {
        mode: 'existing-pdf',
        pageCount: request.analyzedPdf.pageCount,
        pages: request.analyzedPdf.pages,
        acroFormFields: request.analyzedPdf.acroFormFields,
        pageImagesAttached: request.analyzedPdf.pageImagesPng.length,
      }
    : {
        mode: 'blank-canvas',
        pageCount: 1,
        pages: [{ pageIndex: 0, ...request.blankPageSize }],
        acroFormFields: [],
        pageImagesAttached: 0,
      };

  return [
    '## 帳票テンプレート情報',
    JSON.stringify(pdfContext, null, 2),
    '',
    '## kintoneアプリのフィールド定義一覧',
    JSON.stringify(request.fields, null, 2),
    request.userInstruction.trim() !== ''
      ? `\n## ユーザーからの追加指示\n${request.userInstruction.trim()}`
      : '',
  ].join('\n');
};

const createLanguageModel = async (
  raw: ProviderSettings,
  fetch: typeof globalThis.fetch
): Promise<LanguageModel> => {
  const apiKey = PROXY_MANAGED_API_KEY;
  const settings = normalizeProviderSettings(raw);

  switch (settings.providerType) {
    case 'openai': {
      const { createOpenAI } = await import(/* webpackMode: "eager" */ '@ai-sdk/openai');
      return createOpenAI({ apiKey, fetch }).responses(settings.model);
    }
    case 'anthropic': {
      const { createAnthropic } = await import(/* webpackMode: "eager" */ '@ai-sdk/anthropic');
      return createAnthropic({ apiKey, fetch })(settings.model);
    }
    case 'google': {
      const { createGoogleGenerativeAI } = await import(
        /* webpackMode: "eager" */ '@ai-sdk/google'
      );
      return createGoogleGenerativeAI({ apiKey, fetch })(settings.model);
    }
    case 'azure-openai': {
      const { createAzure } = await import(/* webpackMode: "eager" */ '@ai-sdk/azure');
      return createAzure({
        apiKey,
        fetch,
        resourceName: settings.azureResourceName,
        apiVersion: settings.azureApiVersion || undefined,
        useDeploymentBasedUrls: true,
      }).chat(settings.azureDeploymentName);
    }
    case 'openrouter':
    case 'custom': {
      const { createOpenAICompatible } = await import(
        /* webpackMode: "eager" */ '@ai-sdk/openai-compatible'
      );
      return createOpenAICompatible({
        name: settings.providerType,
        baseURL: settings.providerType === 'openrouter' ? OPENROUTER_BASE_URL : settings.baseUrl,
        apiKey,
        fetch,
      }).chatModel(settings.model);
    }
    case 'kintone-ai':
      throw new Error('kintone-ai は外部AI SDK言語モデルでは初期化できません');
  }
};

const formatAiSdkError = (error: unknown): Error => {
  if (RetryError.isInstance(error)) {
    return formatAiSdkError(error.lastError);
  }
  if (error instanceof ProxyFetchError) {
    return error;
  }
  if (APICallError.isInstance(error)) {
    if (error.cause instanceof ProxyFetchError) {
      return error.cause;
    }
    const status = error.statusCode;
    if (status === 401 || status === 403) {
      return new Error(
        `AIプロバイダーの認証に失敗しました（HTTP ${status}）。APIキーやアクセス権限を確認してください。`
      );
    }
    if (status === 404) {
      return new Error(
        '指定したAIモデルまたはエンドポイントが見つかりません（HTTP 404）。モデル名や設定を確認してください。'
      );
    }
    if (status === 429) {
      return new Error(
        'AIプロバイダーのレート制限または利用枠上限に達しました（HTTP 429）。時間をおいて再試行してください。'
      );
    }
    const detail = sanitizeErrorDetail(error.message);
    if (status !== undefined) {
      return new Error(
        detail ? `AI APIエラー（HTTP ${status}）: ${detail}` : `AI APIエラー（HTTP ${status}）`
      );
    }
    return new Error(detail || 'AI APIの呼び出しに失敗しました');
  }
  const fallbackMessage = sanitizeErrorDetail(
    error instanceof Error ? error.message : String(error)
  );
  return new Error(fallbackMessage || 'AI APIの呼び出しに失敗しました');
};

const TRUNCATED_OUTPUT_ERROR_MESSAGE =
  'AIの応答が最大出力トークン数に達して途中で途切れました。対象フィールドを絞るか、補足指示で出力項目を限定して再試行してください。';

const EMPTY_OUTPUT_ERROR_MESSAGE = 'AIの応答が空でした。入力条件を見直して再試行してください。';

const MAPPING_STRUCTURED_OUTPUT = Output.object({
  schema: AiMappingStructuredOutputSchema,
  name: 'pdf_mapping_suggestions',
  description: 'kintone帳票PDFのフィールドマッピング提案',
});

const unwrapRetryError = (error: unknown): unknown =>
  RetryError.isInstance(error) ? unwrapRetryError(error.lastError) : error;

/**
 * モデルやプロバイダーが Structured Output / JSON モードをサポートしていないために
 * HTTP 400 / 422 を返した場合のみ true を返す。
 */
const isStructuredOutputUnsupportedError = (error: unknown): boolean => {
  const unwrapped = unwrapRetryError(error);
  if (!APICallError.isInstance(unwrapped)) {
    return false;
  }
  if (unwrapped.statusCode !== 400 && unwrapped.statusCode !== 422) {
    return false;
  }
  const haystack = `${unwrapped.message ?? ''}\n${unwrapped.responseBody ?? ''}`;
  return /response_format|json_schema|text\.format|structured.?output|json_object|response_?json_?schema|response_?schema|response_?mime_?type|json\s+mode|output_config|output_format/i.test(
    haystack
  );
};

const recoverFromNoObjectGeneratedError = (error: NoObjectGeneratedError): AiMappingResponse => {
  if (error.finishReason === 'length') {
    throw new Error(TRUNCATED_OUTPUT_ERROR_MESSAGE);
  }
  if (typeof error.text === 'string' && error.text.trim() !== '') {
    return parseAiMappingJsonText(error.text);
  }
  throw formatAiSdkError(error);
};

/**
 * Structured Output (`Output.object`) を優先してマッピング提案を生成し、
 * 非対応エンドポイントやコードフェンス混入等の揺れを安全にフォールバック救済する。
 */
export const executeMappingGeneration = async (params: {
  model: LanguageModel;
  content: UserContent;
  signal?: AbortSignal;
}): Promise<AiMappingResponse> => {
  const { model, content, signal } = params;

  try {
    const result = await generateText({
      model,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content }],
      output: MAPPING_STRUCTURED_OUTPUT,
      maxRetries: 0,
      abortSignal: signal,
    });
    if (result.finishReason === 'length') {
      throw new Error(TRUNCATED_OUTPUT_ERROR_MESSAGE);
    }
    return normalizeAiMappingResponse(result.output);
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    if (NoObjectGeneratedError.isInstance(error)) {
      return recoverFromNoObjectGeneratedError(error);
    }

    if (NoOutputGeneratedError.isInstance(error)) {
      if (NoObjectGeneratedError.isInstance(error.cause)) {
        return recoverFromNoObjectGeneratedError(error.cause);
      }
      throw new Error(EMPTY_OUTPUT_ERROR_MESSAGE);
    }

    if (isStructuredOutputUnsupportedError(error)) {
      let fallbackResult: Awaited<ReturnType<typeof generateText>>;
      try {
        fallbackResult = await generateText({
          model,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content }],
          maxRetries: 0,
          abortSignal: signal,
        });
      } catch (fallbackError) {
        if (signal?.aborted) {
          throw fallbackError;
        }
        throw formatAiSdkError(fallbackError);
      }

      if (fallbackResult.finishReason === 'length') {
        throw new Error(TRUNCATED_OUTPUT_ERROR_MESSAGE);
      }
      return parseAiMappingJsonText(fallbackResult.text);
    }

    throw formatAiSdkError(error);
  }
};

/**
 * Vercel AI SDK + kintone プロキシ経由で動作するマッピングプロバイダー。
 */
export class VercelAiSdkMappingProvider implements AiMappingProvider {
  readonly id: string;
  readonly supportsVision: boolean;

  constructor(private readonly aiConfig: AiCommonConfig) {
    this.id = `ai-sdk:${aiConfig.providerType}`;
    this.supportsVision = aiConfig.sendPageImages;
  }

  async suggestMappings(request: AiMappingRequest): Promise<AiMappingResponse> {
    const endpointResult = buildProxyEndpoint(this.aiConfig);
    if (!endpointResult.ok) {
      throw new Error(`AIプロバイダー設定が不完全です (${endpointResult.reason})`);
    }
    if (this.aiConfig.registeredProxyEndpoint !== endpointResult.endpoint.url) {
      throw new Error(
        'AI設定またはAPIキーが未保存です。共通設定画面でAPIキーを登録・保存してから実行してください。'
      );
    }

    const proxyFetch = createRestrictedProxyFetch({
      endpoint: endpointResult.endpoint,
      proxyFetch: createKintoneProxyTransport({
        pluginId: PLUGIN_ID,
        endpoint: endpointResult.endpoint,
      }),
    });

    const model = await createLanguageModel(this.aiConfig, proxyFetch);
    const content: UserContent = [{ type: 'text', text: buildUserPromptText(request) }];

    if (
      this.supportsVision &&
      request.analyzedPdf &&
      request.analyzedPdf.pageImagesPng.length > 0
    ) {
      for (const pngBytes of request.analyzedPdf.pageImagesPng) {
        content.push({
          type: 'file',
          data: pngBytes,
          mediaType: 'image/png',
        });
      }
    }

    return executeMappingGeneration({
      model,
      content,
      signal: request.signal,
    });
  }
}

/**
 * 将来提供予定の kintone JavaScript AI API 向けの実験的プロバイダーアダプタ。
 * 実行時にグローバル `kintone.ai` の利用可否を検出し、利用可能であれば同一スキーマでマッピング提案を行う。
 */
type ExperimentalKintoneAiApi = {
  generateText?: (params: {
    systemPrompt?: string;
    prompt: string;
  }) => Promise<{ text?: string } | string>;
};

const detectKintoneJsAiApi = (): ExperimentalKintoneAiApi | null => {
  const globalKintone = (globalThis as unknown as { kintone?: { ai?: ExperimentalKintoneAiApi } })
    .kintone;
  if (globalKintone?.ai && typeof globalKintone.ai.generateText === 'function') {
    return globalKintone.ai;
  }
  return null;
};

export class KintoneJsAiMappingProvider implements AiMappingProvider {
  readonly id = 'kintone-ai';
  readonly supportsVision = false;

  async suggestMappings(request: AiMappingRequest): Promise<AiMappingResponse> {
    const api = detectKintoneJsAiApi();
    if (!api?.generateText) {
      throw new Error(
        'この環境では kintone JavaScript AI API がまだ利用できません。共通設定で OpenAI / Anthropic / Gemini 等のプロバイダーを選択してください。'
      );
    }

    const prompt = buildUserPromptText(request);
    const response = await api.generateText({
      systemPrompt: SYSTEM_PROMPT,
      prompt,
    });
    const text = typeof response === 'string' ? response : (response.text ?? '');
    return parseAiMappingJsonText(text);
  }
}

/**
 * 共通設定から適切な AiMappingProvider を生成するファクトリ。
 */
export const createAiMappingProvider = (aiConfig: AiCommonConfig): AiMappingProvider => {
  if (aiConfig.providerType === 'kintone-ai') {
    return new KintoneJsAiMappingProvider();
  }
  return new VercelAiSdkMappingProvider(aiConfig);
};
