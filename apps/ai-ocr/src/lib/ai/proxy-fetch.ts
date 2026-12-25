import {
  createRestrictedProxyFetch as createBaseRestrictedProxyFetch,
  type ProxyFetch,
  ProxyFetchError,
  type ProxyFetchErrorKind,
} from '@repo/ai-proxy/proxy-fetch';

export { type ProxyFetch, ProxyFetchError, type ProxyFetchErrorKind };

/** 画像・PDFのAI-OCRはテキスト生成より時間がかかるため、上限を120秒にする */
export const AI_REQUEST_TIMEOUT_MS = 120_000;

export const createRestrictedProxyFetch = (params: {
  endpoint: Parameters<typeof createBaseRestrictedProxyFetch>[0]['endpoint'];
  proxyFetch: ProxyFetch;
  timeoutMs?: number;
  setTimer?: (callback: () => void, ms: number) => () => void;
}): typeof globalThis.fetch =>
  createBaseRestrictedProxyFetch({
    ...params,
    timeoutMs: params.timeoutMs ?? AI_REQUEST_TIMEOUT_MS,
  });
