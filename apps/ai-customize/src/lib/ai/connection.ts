import { createKetch } from '@konomi-app/ketch';
import { generateText, ToolChoiceViolationError, tool } from 'ai';
import { z } from 'zod';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import { buildAuthHeaders, buildProxyEndpoint, type ProxyEndpoint } from './endpoint';
import { type AiErrorKind, classifyAiError } from './errors';
import { createLanguageModel } from './provider-factory';
import { createRestrictedProxyFetch } from './proxy-fetch';

export type ConnectionAuth = { apiKey: string } | { pluginId: string };

/** 診断は固定の入力と副作用のないツールだけで1往復。通常の会話やアプリ情報を送らない。 */
export const checkAiConnection = async (
  common: PluginCommonConfig,
  auth: ConnectionAuth
): Promise<AiErrorKind | 'success'> => {
  const native = common.providerType === 'kintone';
  if (native && !('pluginId' in auth)) return 'blocked-request';
  const result = native ? null : buildProxyEndpoint(common);
  if (result && !result.ok) return 'blocked-request';
  if (
    result &&
    'pluginId' in auth &&
    (!auth.pluginId || common.registeredProxyEndpoint !== result.endpoint.url)
  )
    return 'blocked-request';
  if ('apiKey' in auth && !auth.apiKey.trim()) return 'auth';
  try {
    const response = await generateText({
      model: await createLanguageModel(
        common,
        result ? diagnosticFetch(common, auth, result.endpoint) : null
      ),
      prompt: 'Call ping once with value "ok".',
      tools: { ping: tool({ inputSchema: z.object({ value: z.literal('ok') }) }) },
      toolChoice: 'required',
      maxRetries: 0,
      maxOutputTokens: Math.min(common.maxOutputTokens, 1024),
      ...(common.temperature === null ? {} : { temperature: common.temperature }),
    });
    const call = response.toolCalls[0];
    return call && !call.dynamic && call.toolName === 'ping' && call.input.value === 'ok'
      ? 'success'
      : 'tool-unsupported';
  } catch (error) {
    // キーを含む可能性のあるエラー本文を画面やログへ出さない
    return ToolChoiceViolationError.isInstance(error)
      ? 'tool-unsupported'
      : classifyAiError(error).kind;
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
      // URLとmethodの完全一致を検証した後にだけ、設定画面で入力中のキーを加える。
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
