import {
  buildExternalAuthHeaders,
  type ExternalProviderType,
  PROXY_MANAGED_API_KEY,
  type ProxyEndpoint,
} from './endpoint';

/**
 * AI SDK のプロバイダーへ渡す、kintone proxy 経由の安全な `fetch` 基盤。
 *
 * - 送信先が登録済み URL と完全一致し POST でなければ通信前に拒否する
 * - AbortSignal とタイムアウトをここで管理する（kintone proxy は AbortSignal 非対応）
 * - kintone proxy の `[body, status, headers]` をヘッダーサニタイズ付きで `Response` へ変換する
 */

export type ProxyFetchErrorKind =
  | 'blocked'
  | 'redirect'
  | 'invalid-response'
  | 'network'
  | 'timeout';

export class ProxyFetchError extends Error {
  override name = 'ProxyFetchError';
  constructor(
    readonly kind: ProxyFetchErrorKind,
    message: string,
    options?: { cause?: unknown }
  ) {
    super(message, options);
  }
}

export type ProxyFetch = (url: string, init: RequestInit) => Promise<Response>;

export type ProxyFetchMessages = {
  blocked?: string;
  unsupportedBody?: string;
  redirect?: string;
  timeout?: string;
  invalidResponse?: (detail: string) => string;
  network?: (detail: string) => string;
  kintoneUnavailable?: string;
  proxyUnavailable?: string;
  invalidProxyResponse?: string;
  invalidStatus?: (rawStatus: string) => string;
};

const DEFAULT_MESSAGES: Required<ProxyFetchMessages> = {
  blocked: 'The request does not match the registered AI endpoint',
  unsupportedBody: 'Unsupported request body',
  redirect: 'The AI endpoint returned a redirect',
  timeout: 'The AI request timed out',
  invalidResponse: () => 'The AI returned an empty or invalid response',
  network: () => 'Could not reach the AI through the Kintone proxy',
  kintoneUnavailable: 'Kintone runtime is unavailable for AI proxy requests',
  proxyUnavailable: 'Kintone proxy API is unavailable',
  invalidProxyResponse: 'Invalid response format from Kintone proxy',
  invalidStatus: (rawStatus) => `Invalid HTTP status from AI endpoint (status: ${rawStatus})`,
};

/** proxy タイムアウトの既定待機上限（ミリ秒） */
export const DEFAULT_AI_REQUEST_TIMEOUT_MS = 90_000;

const NULL_BODY_STATUSES = new Set([204, 205, 304]);
const MAX_ERROR_DETAIL_LENGTH = 200;

type NormalizedRequest = {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
};

const normalizeRequest = async (
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  messages: Required<ProxyFetchMessages>
): Promise<NormalizedRequest> => {
  if (input instanceof Request) {
    const request = init === undefined ? input : new Request(input, init);
    return {
      url: new URL(request.url),
      method: request.method.toUpperCase(),
      headers: request.headers,
      body: request.body === null ? undefined : await request.clone().text(),
    };
  }
  const body = init?.body;
  if (body !== undefined && body !== null && typeof body !== 'string') {
    throw new ProxyFetchError('blocked', messages.unsupportedBody);
  }
  return {
    url: new URL(String(input)),
    method: (init?.method ?? 'GET').toUpperCase(),
    headers: new Headers(init?.headers),
    body: body ?? undefined,
  };
};

const assertAllowed = (
  request: NormalizedRequest,
  endpoint: ProxyEndpoint,
  messages: Required<ProxyFetchMessages>
): void => {
  const { url } = request;
  const allowed =
    url.href === endpoint.url &&
    url.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    url.hash === '' &&
    url.origin === endpoint.origin &&
    url.pathname === endpoint.pathname &&
    url.search === endpoint.search &&
    request.method === endpoint.method;

  if (!allowed) {
    throw new ProxyFetchError('blocked', messages.blocked);
  }
};

const whenAborted = (
  signal: AbortSignal | null | undefined
): { promise: Promise<never>; cancel: () => void } => {
  if (!signal) {
    return { promise: new Promise<never>(() => {}), cancel: () => {} };
  }
  let onAbort: (() => void) | undefined;
  const promise = new Promise<never>((_, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  return {
    promise,
    cancel: () => {
      if (onAbort) {
        signal.removeEventListener('abort', onAbort);
        onAbort = undefined;
      }
    },
  };
};

/**
 * AI SDK が sentinel キーで作った認証ヘッダーを除去する。
 */
const toProxyHeaders = (headers: Headers): Headers => {
  const next = new Headers();
  headers.forEach((value, name) => {
    if (!value.includes(PROXY_MANAGED_API_KEY)) {
      next.set(name, value);
    }
  });
  return next;
};

const toPlainHeaders = (headers: HeadersInit | undefined): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!headers) return result;
  if (headers instanceof Headers) {
    headers.forEach((value, name) => {
      result[name] = value;
    });
    return result;
  }
  if (Array.isArray(headers)) {
    for (const [name, value] of headers) {
      result[name] = value;
    }
    return result;
  }
  for (const [name, value] of Object.entries(headers)) {
    result[name] = value;
  }
  return result;
};

/**
 * 大文字・小文字の差異による認証ヘッダー二重送信を防ぎつつヘッダーを結合する（override 側を優先）。
 */
const mergeHeadersCaseInsensitive = (
  base: Record<string, string>,
  override: Record<string, string>
): Record<string, string> => {
  const overrideLower = new Set(Object.keys(override).map((k) => k.toLowerCase()));
  const merged: Record<string, string> = {};
  for (const [key, value] of Object.entries(base)) {
    if (!overrideLower.has(key.toLowerCase())) {
      merged[key] = value;
    }
  }
  for (const [key, value] of Object.entries(override)) {
    merged[key] = value;
  }
  return merged;
};

/**
 * 秘密情報（Bearer トークン・OpenAI/Anthropic/Google/Azure の API キー等）をマスクして短い表示用詳細文字列にする。
 */
export const sanitizeErrorDetail = (raw: string): string => {
  const masked = raw
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, 'sk-[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}/g, 'AIza[REDACTED]')
    .replace(
      /(['"]?)(x-api-key|x-goog-api-key|api-key)\1\s*([:=])\s*['"]?[^\s,;'"&}]+['"]?/gi,
      '$2$3 [REDACTED]'
    )
    .trim();
  return masked.length > MAX_ERROR_DETAIL_LENGTH
    ? `${masked.slice(0, MAX_ERROR_DETAIL_LENGTH)}…`
    : masked;
};

const extractProxyRejectionDetail = (error: unknown): string => {
  if (typeof error === 'string') {
    return sanitizeErrorDetail(error);
  }
  if (error instanceof Error) {
    return sanitizeErrorDetail(error.message);
  }
  if (typeof error === 'object' && error !== null) {
    const rec = error as Record<string, unknown>;
    const parts: string[] = [];
    if (typeof rec.code === 'string' && rec.code.trim() !== '') {
      parts.push(rec.code.trim());
    }
    if (typeof rec.message === 'string' && rec.message.trim() !== '') {
      parts.push(rec.message.trim());
    }
    if (parts.length > 0) {
      return sanitizeErrorDetail(parts.join(': '));
    }
  }
  return '';
};

const resolveMessages = (overrides?: ProxyFetchMessages): Required<ProxyFetchMessages> => ({
  ...DEFAULT_MESSAGES,
  ...overrides,
});

/**
 * kintone.proxy / kintone.plugin.app.proxy の戻り値 `[body, status, headers]` を
 * Fetch API の `Response` へ安全に変換する。
 *
 * Cloudflare 経由の API 等が返す改行連結 `Set-Cookie` や非 ISO-8859-1 ヘッダーで
 * `new Response()` が `TypeError` を投げるのを防ぐため、ヘッダーを 1 行ずつサニタイズする。
 */
export const buildResponseFromKintoneProxy = (
  rawResult: unknown,
  messageOverrides?: Pick<ProxyFetchMessages, 'invalidProxyResponse' | 'invalidStatus'>
): Response => {
  const messages = resolveMessages(messageOverrides);
  if (!Array.isArray(rawResult) || rawResult.length < 2) {
    throw new ProxyFetchError('invalid-response', messages.invalidProxyResponse);
  }

  const [rawBody, rawStatus, rawHeaders] = rawResult;
  const status = typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    throw new ProxyFetchError('invalid-response', messages.invalidStatus(String(rawStatus)));
  }

  const headers = new Headers();
  if (rawHeaders && typeof rawHeaders === 'object' && !Array.isArray(rawHeaders)) {
    for (const [rawKey, rawValue] of Object.entries(rawHeaders as Record<string, unknown>)) {
      const key = rawKey.trim();
      if (key === '' || key.startsWith(':')) continue;
      const rawItems = Array.isArray(rawValue) ? rawValue : [rawValue];
      for (const item of rawItems) {
        if (item === undefined || item === null) continue;
        const lines = String(item).split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === '') continue;
          try {
            headers.append(key, trimmed);
          } catch {
            // Fetch Headers 規格に合わない個別ヘッダーは無視し、本文を活かす
          }
        }
      }
    }
  }

  if (NULL_BODY_STATUSES.has(status)) {
    return new Response(null, { status, headers });
  }

  const bodyText = typeof rawBody === 'string' ? rawBody : rawBody == null ? '' : String(rawBody);
  return new Response(bodyText, { status, headers });
};

export type KintoneProxyApiLike = {
  proxy?: (
    url: string,
    method: string,
    headers: Record<string, string>,
    data: string | Record<string, unknown>
  ) => Promise<unknown>;
  plugin?: {
    app?: {
      proxy?: (
        pluginId: string,
        url: string,
        method: string,
        headers: Record<string, string>,
        data: string | Record<string, unknown>
      ) => Promise<unknown>;
      getProxyConfig?: (
        url: string,
        method: string
      ) => { headers?: Record<string, string>; data?: Record<string, string> } | null;
    };
  };
};

/**
 * kintone 環境向けの安全なプロキシ通信トランスポートを生成する。
 *
 * - 設定画面（`getProxyConfig` が取得できる場合）は `kintone.proxy` へ認証ヘッダーを付与して送信する。
 * - 通常画面（`getProxyConfig` 非対応または未登録）は `kintone.plugin.app.proxy` を使用する。
 */
export const createKintoneProxyTransport = (params: {
  pluginId: string;
  endpoint: ProxyEndpoint;
  kintoneApi?: KintoneProxyApiLike;
  messages?: ProxyFetchMessages;
}): ProxyFetch => {
  const { pluginId, endpoint } = params;
  const messages = resolveMessages(params.messages);

  return async (url, init) => {
    const api =
      params.kintoneApi ?? (globalThis as unknown as { kintone?: KintoneProxyApiLike }).kintone;
    if (!api) {
      throw new ProxyFetchError('network', messages.kintoneUnavailable);
    }

    const method = (init.method ?? 'POST').toUpperCase();
    if (url !== endpoint.url || method !== endpoint.method) {
      throw new ProxyFetchError('blocked', messages.blocked);
    }
    const requestHeaders = toPlainHeaders(init.headers);
    const body = typeof init.body === 'string' ? init.body : {};

    if (typeof api.plugin?.app?.getProxyConfig === 'function' && typeof api.proxy === 'function') {
      let savedConfig: { headers?: Record<string, string> } | null = null;
      try {
        savedConfig = api.plugin.app.getProxyConfig(endpoint.url, endpoint.method);
      } catch {
        savedConfig = null;
      }
      if (savedConfig?.headers && Object.keys(savedConfig.headers).length > 0) {
        const mergedHeaders = mergeHeadersCaseInsensitive(requestHeaders, savedConfig.headers);
        const rawResult = await api.proxy(endpoint.url, endpoint.method, mergedHeaders, body);
        return buildResponseFromKintoneProxy(rawResult, messages);
      }
    }

    if (typeof api.plugin?.app?.proxy === 'function') {
      const rawResult = await api.plugin.app.proxy(
        pluginId,
        endpoint.url,
        endpoint.method,
        requestHeaders,
        body
      );
      return buildResponseFromKintoneProxy(rawResult, messages);
    }

    throw new ProxyFetchError('network', messages.proxyUnavailable);
  };
};

export const createRestrictedProxyFetch = (params: {
  endpoint: ProxyEndpoint;
  proxyFetch: ProxyFetch;
  timeoutMs?: number;
  setTimer?: (callback: () => void, ms: number) => () => void;
  messages?: ProxyFetchMessages;
}): typeof globalThis.fetch => {
  const { endpoint, proxyFetch, timeoutMs = DEFAULT_AI_REQUEST_TIMEOUT_MS } = params;
  const messages = resolveMessages(params.messages);
  const setTimer =
    params.setTimer ??
    ((callback, ms) => {
      const id = setTimeout(callback, ms);
      return () => clearTimeout(id);
    });

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = await normalizeRequest(input, init, messages);
    assertAllowed(request, endpoint, messages);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    signal?.throwIfAborted();

    let cancelTimer = () => {};
    const timeout = new Promise<never>((_, reject) => {
      cancelTimer = setTimer(
        () => reject(new ProxyFetchError('timeout', messages.timeout)),
        timeoutMs
      );
    });

    const call = (async () => {
      try {
        return await proxyFetch(request.url.href, {
          method: request.method,
          headers: toProxyHeaders(request.headers),
          body: request.body,
        });
      } catch (error) {
        if (error instanceof ProxyFetchError) {
          throw error;
        }
        if (error instanceof TypeError || error instanceof RangeError) {
          throw new ProxyFetchError(
            'invalid-response',
            messages.invalidResponse(sanitizeErrorDetail(error.message)),
            { cause: error }
          );
        }
        throw new ProxyFetchError('network', messages.network(extractProxyRejectionDetail(error)), {
          cause: error,
        });
      }
    })();

    const aborted = whenAborted(signal);
    try {
      const response = await Promise.race([call, aborted.promise, timeout]);
      if (response.status >= 300 && response.status < 400) {
        throw new ProxyFetchError('redirect', messages.redirect);
      }
      return response;
    } finally {
      cancelTimer();
      aborted.cancel();
      call.catch(() => {});
    }
  }) as typeof globalThis.fetch;
};

/**
 * 接続診断用の制限付きプロキシ fetch を生成する。
 * - `{ apiKey }` 指定時: URL・method の完全一致検証後に `kintone.proxy` へ認証ヘッダーを付与して送信する。
 * - `{ pluginId }` 指定時: `kintone.plugin.app.proxy` を通じて保存済みプロキシ設定で送信する。
 */
export const createDiagnosticProxyFetch = (params: {
  providerType: ExternalProviderType;
  endpoint: ProxyEndpoint;
  auth: { apiKey: string } | { pluginId: string };
  timeoutMs?: number;
  setTimer?: (callback: () => void, ms: number) => () => void;
  kintoneApi?: KintoneProxyApiLike;
  messages?: ProxyFetchMessages;
}): typeof globalThis.fetch => {
  const messages = resolveMessages(params.messages);
  return createRestrictedProxyFetch({
    endpoint: params.endpoint,
    timeoutMs: params.timeoutMs,
    setTimer: params.setTimer,
    messages,
    proxyFetch: async (url, init) => {
      const api =
        params.kintoneApi ?? (globalThis as unknown as { kintone?: KintoneProxyApiLike }).kintone;
      if (!api) {
        throw new ProxyFetchError('network', messages.kintoneUnavailable);
      }
      const method = (init.method ?? 'POST').toUpperCase();
      if (url !== params.endpoint.url || method !== params.endpoint.method) {
        throw new ProxyFetchError('blocked', messages.blocked);
      }
      const baseHeaders = toPlainHeaders(init.headers);
      const body = typeof init.body === 'string' ? init.body : {};
      if ('apiKey' in params.auth) {
        const trimmedKey = params.auth.apiKey.trim();
        if (trimmedKey === '') {
          throw new ProxyFetchError('blocked', messages.blocked);
        }
        if (typeof api.proxy !== 'function') {
          throw new ProxyFetchError('network', messages.proxyUnavailable);
        }
        const merged = mergeHeadersCaseInsensitive(
          baseHeaders,
          buildExternalAuthHeaders(params.providerType, trimmedKey)
        );
        const rawResult = await api.proxy(url, method, merged, body);
        return buildResponseFromKintoneProxy(rawResult, messages);
      }
      if (typeof api.plugin?.app?.proxy !== 'function') {
        throw new ProxyFetchError('network', messages.proxyUnavailable);
      }
      const rawResult = await api.plugin.app.proxy(
        params.auth.pluginId,
        url,
        method,
        baseHeaders,
        body
      );
      return buildResponseFromKintoneProxy(rawResult, messages);
    },
  });
};
