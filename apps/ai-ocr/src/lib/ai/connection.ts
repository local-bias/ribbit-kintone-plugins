import { createDiagnosticProxyFetch } from '@repo/ai-proxy/proxy-fetch';
import { generateText } from 'ai';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import { buildProxyEndpoint } from './endpoint';
import { type AiErrorKind, classifyAiError } from './errors';
import { KINTONE_AI_VISION_SUPPORTED } from './kintone-settings';
import { createLanguageModel } from './provider-factory';
import { AI_REQUEST_TIMEOUT_MS } from './proxy-fetch';

export type ConnectionAuth = { apiKey: string } | { pluginId: string };

const PROBE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAJklEQVR4nO3NsQ0AAAzCMP5/un0CN8k2k6Sqqqqqqqqqqqqqqr4v7/YBfwN7P8YAAAAASUVORK5CYII=';

const base64ToUint8Array = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

/**
 * AI 接続および Vision (画像入力) 対応の疎通診断を行う。
 */
export const checkAiConnection = async (
  common: PluginCommonConfig,
  auth: ConnectionAuth
): Promise<AiErrorKind | 'success'> => {
  const native = common.providerType === 'kintone';
  if (native) {
    if (!KINTONE_AI_VISION_SUPPORTED) return 'kintone-vision-unsupported';
    if (!('pluginId' in auth)) return 'blocked-request';
  }
  const result = native ? null : buildProxyEndpoint(common);
  if (result && !result.ok) return 'blocked-request';
  if (
    result &&
    'pluginId' in auth &&
    (!auth.pluginId || common.registeredProxyEndpoint !== result.endpoint.url)
  ) {
    return 'blocked-request';
  }
  if ('apiKey' in auth && !auth.apiKey.trim()) return 'auth';

  try {
    const fetch =
      result && common.providerType !== 'kintone'
        ? createDiagnosticProxyFetch({
            providerType: common.providerType,
            endpoint: result.endpoint,
            auth,
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
          })
        : null;
    const response = await generateText({
      model: await createLanguageModel(common, fetch),
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Confirm you can inspect the attached image by replying with exactly OK.',
            },
            {
              type: 'file',
              data: base64ToUint8Array(PROBE_PNG_BASE64),
              mediaType: 'image/png',
            },
          ],
        },
      ],
      maxRetries: 0,
      maxOutputTokens: 64,
    });
    return response.text.trim().length > 0 ? 'success' : 'empty-response';
  } catch (error) {
    return classifyAiError(error).kind;
  }
};
