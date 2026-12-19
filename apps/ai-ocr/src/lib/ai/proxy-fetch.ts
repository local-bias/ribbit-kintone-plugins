import { PROXY_MANAGED_API_KEY, type ProxyEndpoint } from './endpoint';

/**
 * AI SDKのプロバイダーへ渡す、kintoneのproxy経由の`fetch`。
 *
 * - 送信先がproxy設定に登録したURLと完全一致し、POSTでなければ通信前に拒否する
 * - `ketch`も`kintone.plugin.app.proxy`も`AbortSignal`を読まないため、中断とタイムアウトはここで管理する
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

/** 画像・PDFのAI-OCRはテキスト生成より時間がかかるため、上限を120秒にする */
export const AI_REQUEST_TIMEOUT_MS = 120_000;

type NormalizedRequest = { url: URL; method: string; headers: Headers; body: string | undefined };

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
    if (!value.includes(PROXY_MANAGED_API_KEY)) next.set(name, value);
  });
  return next;
};

export const createRestrictedProxyFetch = (params: {
  endpoint: ProxyEndpoint;
  proxyFetch: ProxyFetch;
  timeoutMs?: number;
  setTimer?: (callback: () => void, ms: number) => () => void;
}): typeof globalThis.fetch => {
  const { endpoint, proxyFetch, timeoutMs = AI_REQUEST_TIMEOUT_MS } = params;
  const setTimer =
    params.setTimer ??
    ((callback, ms) => {
      const id = setTimeout(callback, ms);
      return () => clearTimeout(id);
    });

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = await normalizeRequest(input, init);
    assertAllowed(request, endpoint);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    signal?.throwIfAborted();

    let cancelTimer = () => {};
    const timeout = new Promise<never>((_, reject) => {
      cancelTimer = setTimer(
        () => reject(new ProxyFetchError('timeout', 'The AI request timed out')),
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
        if (error instanceof TypeError || error instanceof RangeError) {
          throw new ProxyFetchError(
            'invalid-response',
            'The AI returned an empty or invalid response',
            { cause: error }
          );
        }
        throw new ProxyFetchError('network', 'Could not reach the AI through the Kintone proxy', {
          cause: error,
        });
      }
    })();

    try {
      const response = await Promise.race([call, whenAborted(signal), timeout]);
      if (response.status >= 300 && response.status < 400) {
        throw new ProxyFetchError('redirect', 'The AI endpoint returned a redirect');
      }
      return response;
    } finally {
      cancelTimer();
      call.catch(() => {});
    }
  }) as typeof globalThis.fetch;
};
