import { createKetch } from '@konomi-app/ketch';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { generateText } from 'ai';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import { type AiError, classifyAiError } from '@/lib/ai/errors';
import { KINTONE_AI_VISION_SUPPORTED } from '@/lib/ai/kintone-settings';
import { createLanguageModel } from '@/lib/ai/provider-factory';
import { createRestrictedProxyFetch } from '@/lib/ai/proxy-fetch';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import { buildExtractionTarget } from './field-schema';
import { FileValidationError, prepareFileForOcr } from './file-processor';
import { buildOcrSystemPrompt, buildOcrUserPrompt, parseOcrJsonResponse } from './prompt';
import { buildApplyPlan, type OcrApplyPlan } from './value-normalizer';

export type RunAiOcrResult =
  | { ok: true; plan: OcrApplyPlan }
  | { ok: false; error: AiError }
  | { ok: false; fileError: FileValidationError['code'] };

export const runAiOcr = async (params: {
  common: PluginCommonConfig;
  condition: PluginCondition;
  blob: Blob;
  fileName: string;
  contentType?: string;
  formFields: kintoneAPI.FieldProperties;
  record?: kintoneAPI.RecordData;
  pluginId: string;
  signal?: AbortSignal;
}): Promise<RunAiOcrResult> => {
  const { common, condition, blob, fileName, contentType, formFields, record, pluginId, signal } =
    params;

  const native = common.providerType === 'kintone';
  if (native && !KINTONE_AI_VISION_SUPPORTED) {
    return {
      ok: false,
      error: { kind: 'kintone-vision-unsupported', retryable: false, detail: '' },
    };
  }

  const endpointResult = native ? null : buildProxyEndpoint(common);
  if (endpointResult && !endpointResult.ok) {
    return { ok: false, error: { kind: 'blocked-request', retryable: false, detail: '' } };
  }
  if (
    endpointResult &&
    (!pluginId || common.registeredProxyEndpoint !== endpointResult.endpoint.url)
  ) {
    return { ok: false, error: { kind: 'blocked-request', retryable: false, detail: '' } };
  }

  let prepared: Awaited<ReturnType<typeof prepareFileForOcr>>;
  try {
    prepared = await prepareFileForOcr({
      blob,
      fileName,
      contentType,
      maxImageEdgePx: common.maxImageEdgePx,
    });
  } catch (error) {
    if (error instanceof FileValidationError) {
      return { ok: false, fileError: error.code };
    }
    return { ok: false, error: classifyAiError(error) };
  }

  const target = buildExtractionTarget(condition, formFields);
  if (target.fields.length === 0 && target.subtables.length === 0) {
    return {
      ok: true,
      plan: { fileName: prepared.fileName, fields: [], subtables: [], notes: '' },
    };
  }

  try {
    const fetchImpl = endpointResult
      ? createRestrictedProxyFetch({
          endpoint: endpointResult.endpoint,
          proxyFetch: createKetch({ pluginId, debug: false }),
        })
      : null;

    const model = await createLanguageModel(common, fetchImpl);

    const response = await generateText({
      model,
      system: buildOcrSystemPrompt({
        executionMode: condition.executionMode,
        additionalSystemPrompt: common.additionalSystemPrompt,
        customPrompt: condition.customPrompt,
      }),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: buildOcrUserPrompt(target, prepared.fileName) },
            {
              type: 'file',
              data: prepared.data,
              mediaType: prepared.mediaType,
            },
          ],
        },
      ],
      maxRetries: 0,
      maxOutputTokens: 4096,
      abortSignal: signal,
    });

    const parsed = parseOcrJsonResponse(response.text);
    if (!parsed) {
      return { ok: false, error: { kind: 'invalid-json', retryable: true, detail: '' } };
    }

    const plan = buildApplyPlan({
      fileName: prepared.fileName,
      ocr: parsed,
      target,
      record,
      condition,
    });

    return { ok: true, plan };
  } catch (error) {
    return { ok: false, error: classifyAiError(error) };
  }
};
