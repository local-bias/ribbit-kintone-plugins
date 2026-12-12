import { PROXY_MANAGED_API_KEY, type ProxyEndpoint } from './endpoint';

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

export const AI_REQUEST_TIMEOUT_MS = 90_000;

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
  init: RequestInit | undefined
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
    throw new ProxyFetchError('blocked', 'Unsupported request body');
  }
  return {
    url: new URL(String(input)),
    method: (init?.method ?? 'GET').toUpperCase(),
    headers: new Headers(init?.headers),
    body: body ?? undefined,
  };
};

const assertAllowed = (request: NormalizedRequest, endpoint: ProxyEndpoint): void => {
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
    throw new ProxyFetchError('blocked', 'The request does not match the registered AI endpoint');
  }
};

const whenAborted = (signal: AbortSignal | null | undefined): Promise<never> =>
  new Promise((_, reject) => {
    if (!signal) return;
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });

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

/**
 * kintone.proxy / kintone.plugin.app.proxy の戻り値 `[body, status, headers]` を
 * Fetch API の `Response` へ安全に変換する。
 *
 * OpenAI（Cloudflare 経由）等の外部 API は複数の `Set-Cookie` ヘッダーを返し、
 * kintone プロキシがそれらを改行（`\n`）連結して返すことがある。
 * 素の `new Response(body, { status, headers })` は改行や非 ISO-8859-1 ヘッダーで
 * `TypeError` を投げて正常な JSON 本文ごと破棄してしまうため、ヘッダーを1件ずつサニタイズする。
 */
export const buildResponseFromKintoneProxy = (rawResult: unknown): Response => {
  if (!Array.isArray(rawResult) || rawResult.length < 2) {
    throw new ProxyFetchError('invalid-response', 'kintoneプロキシからの応答形式が不正でした');
  }

  const [rawBody, rawStatus, rawHeaders] = rawResult;
  const status = typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    throw new ProxyFetchError(
      'invalid-response',
      `AIからの応答ステータスが不正でした (status: ${String(rawStatus)})`
    );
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
            // Fetch Headers 規格に合わない個別ヘッダーは無視し、正常なレスポンス本文を活かす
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

type KintoneGlobalLike = {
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
 * - プラグイン設定画面では `kintone.plugin.app.proxy` が公式非対応（かつ「アプリを更新」前の
 *   未反映設定を参照できない）ため、`getProxyConfig(endpoint.url, 'POST')` が取得できる場合は
 *   `kintone.proxy` へ認証ヘッダーを付与して送信する（`createRestrictedProxyFetch` が
 *   `endpoint.url` 完全一致を事前検証済みのため他ホストへは絶対に送出されない）。
 * - 通常画面（`getProxyConfig` が利用不可または null）では `kintone.plugin.app.proxy` を使用する。
 */
export const createKintoneProxyTransport = (params: {
  pluginId: string;
  endpoint: ProxyEndpoint;
  kintoneApi?: KintoneGlobalLike;
}): ProxyFetch => {
  const { pluginId, endpoint } = params;

  return async (url, init) => {
    const api =
      params.kintoneApi ?? (globalThis as unknown as { kintone?: KintoneGlobalLike }).kintone;
    if (!api) {
      throw new ProxyFetchError('network', 'kintone環境外のためAIプロキシ通信を実行できません');
    }

    const method = (init.method ?? 'POST').toUpperCase();
    // 単独呼び出し時にも登録済みエンドポイント以外へ認証ヘッダーを送出しないよう自己検証する
    if (url !== endpoint.url || method !== endpoint.method) {
      throw new ProxyFetchError('blocked', 'The request does not match the registered AI endpoint');
    }
    const requestHeaders = toPlainHeaders(init.headers);
    const body = typeof init.body === 'string' ? init.body : {};

    // プラグイン設定画面: 保存済みプロキシ設定を取得し、設定画面でも動作する kintone.proxy で送信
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
        return buildResponseFromKintoneProxy(rawResult);
      }
    }

    // 通常画面（または getProxyConfig 未登録時のフォールバック）
    if (typeof api.plugin?.app?.proxy === 'function') {
      const rawResult = await api.plugin.app.proxy(
        pluginId,
        endpoint.url,
        endpoint.method,
        requestHeaders,
        body
      );
      return buildResponseFromKintoneProxy(rawResult);
    }

    throw new ProxyFetchError('network', 'kintoneプロキシAPIが利用できません');
  };
};

export const createRestrictedProxyFetch = (params: {
  endpoint: ProxyEndpoint;
  proxyFetch: ProxyFetch;
  timeoutMs?: number;
}): typeof globalThis.fetch => {
  const { endpoint, proxyFetch, timeoutMs = AI_REQUEST_TIMEOUT_MS } = params;

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = await normalizeRequest(input, init);
    assertAllowed(request, endpoint);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    signal?.throwIfAborted();

    let timerId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timerId = setTimeout(
        () => reject(new ProxyFetchError('timeout', 'AIリクエストがタイムアウトしました')),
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
          const detail = sanitizeErrorDetail(error.message);
          throw new ProxyFetchError(
            'invalid-response',
            detail
              ? `AIからの応答が空または不正なステータスでした (${detail})`
              : 'AIからの応答が空または不正なステータスでした',
            { cause: error }
          );
        }
        const detail = extractProxyRejectionDetail(error);
        throw new ProxyFetchError(
          'network',
          detail
            ? `kintoneプロキシ経由のAI通信に失敗しました (${detail})`
            : 'kintoneプロキシ経由のAI通信に失敗しました',
          { cause: error }
        );
      }
    })();

    try {
      const response = await Promise.race([call, whenAborted(signal), timeout]);
      if (response.status >= 300 && response.status < 400) {
        throw new ProxyFetchError('redirect', 'AIエンドポイントがリダイレクトを返しました');
      }
      return response;
    } finally {
      if (timerId !== undefined) clearTimeout(timerId);
      call.catch(() => {});
    }
  }) as typeof globalThis.fetch;
};
