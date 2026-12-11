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
        if (error instanceof TypeError || error instanceof RangeError) {
          throw new ProxyFetchError(
            'invalid-response',
            'AIからの応答が空または不正なステータスでした',
            { cause: error }
          );
        }
        throw new ProxyFetchError('network', 'kintoneプロキシ経由のAI通信に失敗しました', {
          cause: error,
        });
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
