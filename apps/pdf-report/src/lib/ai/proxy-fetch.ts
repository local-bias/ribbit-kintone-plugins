import {
  DEFAULT_AI_REQUEST_TIMEOUT_MS as AI_REQUEST_TIMEOUT_MS,
  buildResponseFromKintoneProxy as buildBaseResponse,
  createRestrictedProxyFetch as createBaseRestrictedProxyFetch,
  createKintoneProxyTransport as createBaseTransport,
  type KintoneProxyApiLike,
  type ProxyFetch,
  ProxyFetchError,
  type ProxyFetchErrorKind,
  type ProxyFetchMessages,
  sanitizeErrorDetail,
} from '@repo/ai-proxy/proxy-fetch';
import type { ProxyEndpoint } from './endpoint';

export {
  AI_REQUEST_TIMEOUT_MS,
  type ProxyFetch,
  ProxyFetchError,
  type ProxyFetchErrorKind,
  sanitizeErrorDetail,
};

const JA_PROXY_FETCH_MESSAGES: ProxyFetchMessages = {
  blocked: 'The request does not match the registered AI endpoint',
  unsupportedBody: 'Unsupported request body',
  redirect: 'AIエンドポイントがリダイレクトを返しました',
  timeout: 'AIリクエストがタイムアウトしました',
  invalidResponse: (detail) =>
    detail
      ? `AIからの応答が空または不正なステータスでした (${detail})`
      : 'AIからの応答が空または不正なステータスでした',
  network: (detail) =>
    detail
      ? `Kintoneプロキシ経由のAI通信に失敗しました (${detail})`
      : 'Kintoneプロキシ経由のAI通信に失敗しました',
  kintoneUnavailable: 'Kintone環境外のためAIプロキシ通信を実行できません',
  proxyUnavailable: 'KintoneプロキシAPIが利用できません',
  invalidProxyResponse: 'Kintoneプロキシからの応答形式が不正でした',
  invalidStatus: (rawStatus) => `AIからの応答ステータスが不正でした (status: ${rawStatus})`,
};

export const buildResponseFromKintoneProxy = (rawResult: unknown): Response =>
  buildBaseResponse(rawResult, JA_PROXY_FETCH_MESSAGES);

export const createKintoneProxyTransport = (params: {
  pluginId: string;
  endpoint: ProxyEndpoint;
  kintoneApi?: KintoneProxyApiLike;
}): ProxyFetch => createBaseTransport({ ...params, messages: JA_PROXY_FETCH_MESSAGES });

export const createRestrictedProxyFetch = (params: {
  endpoint: ProxyEndpoint;
  proxyFetch: ProxyFetch;
  timeoutMs?: number;
}): typeof globalThis.fetch =>
  createBaseRestrictedProxyFetch({ ...params, messages: JA_PROXY_FETCH_MESSAGES });
