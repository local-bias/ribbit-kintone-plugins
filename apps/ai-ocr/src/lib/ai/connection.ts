import { createKetch } from '@konomi-app/ketch';
import { generateText } from 'ai';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import { buildAuthHeaders, buildProxyEndpoint, type ProxyEndpoint } from './endpoint';
import { type AiErrorKind, classifyAiError } from './errors';
import { KINTONE_AI_VISION_SUPPORTED } from './kintone-settings';
import { createLanguageModel } from './provider-factory';
import { createRestrictedProxyFetch } from './proxy-fetch';

export type ConnectionAuth = { apiKey: string } | { pluginId: string };

/**
 * 32x32 の単色 PNG (88バイト)。
 * Vision 対応モデルかどうかを安全かつ最小コストで確認する疎通チェック用画像。
 */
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
 * アプリの実データやレコード内容は送信せず、最小のテスト画像のみを送る。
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
    const response = await generateText({
      model: await createLanguageModel(
        common,
        result ? diagnosticFetch(common, auth, result.endpoint) : null
      ),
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

const diagnosticFetch = (
  common: PluginCommonConfig,
  auth: ConnectionAuth,
  endpoint: ProxyEndpoint
) => {
  const proxy = createKetch({
    debug: false,
    ...('pluginId' in auth ? { pluginId: auth.pluginId } : {}),
  });
  return createRestrictedProxyFetch({
    endpoint,
    proxyFetch: (url, init) => {
      const headers = new Headers(init.headers);
      if ('apiKey' in auth) {
        for (const [name, value] of Object.entries(
          buildAuthHeaders(common.providerType, auth.apiKey.trim())
        )) {
          headers.set(name, value);
        }
      }
      return proxy(url, { ...init, headers });
    },
  });
};
