import {
  type PluginCondition,
  PROXY_HTTP_METHODS,
  PROXY_UPLOAD_METHODS,
  type ProxyHttpMethod,
  type ProxyUploadMethod,
} from '@/schema/plugin-config';
import {
  isUrlAllowedByPrefix,
  normalizeRequestUrl,
  normalizeUrlPrefix,
  type QueryInput,
  resolveProfileUrl,
  UrlValidationError,
} from './url-matcher';

export const SECRET_PROXY_GLOBAL_NAME = 'ribbitSecretProxy' as const;
export const SECRET_PROXY_READY_EVENT = 'ribbit-secret-proxy:ready' as const;

export type SecretProxyErrorCode =
  | 'FORBIDDEN_ENDPOINT'
  | 'PROFILE_NOT_FOUND'
  | 'UNSUPPORTED_METHOD'
  | 'INVALID_URL'
  | 'INVALID_ARGUMENT'
  | 'PROXY_UNAVAILABLE'
  | 'PROXY_ERROR'
  | 'ABORTED';

export class SecretProxyError extends Error {
  readonly code: SecretProxyErrorCode;

  constructor(code: SecretProxyErrorCode, message: string) {
    super(message);
    this.name = 'SecretProxyError';
    this.code = code;
  }
}

export interface SecretProxyProfileSummary {
  /** プロファイル識別キー */
  readonly key: string;
  /** 用途メモ */
  readonly memo: string;
  /** 許可されているベース URL（前方一致） */
  readonly urlPrefix: string;
  /** 許可されている HTTP メソッド一覧 */
  readonly methods: readonly ProxyHttpMethod[];
  /** 登録されている秘匿ヘッダーのキー名（値は非公開） */
  readonly headerNames: readonly string[];
  /** 登録されている秘匿パラメータのキー名（値は非公開） */
  readonly dataKeys: readonly string[];
}

export interface SecretProxyRequestInit {
  /** ベース URL に結合する相対パス、または許可範囲内のフル URL */
  path?: string;
  /** 追加のクエリパラメータ */
  query?: QueryInput;
  /** HTTP メソッド（省略時はプロファイル設定から自動選択） */
  method?: ProxyHttpMethod;
  /** 追加リクエストヘッダー（シークレット以外） */
  headers?: HeadersInit;
  /** リクエストボディ（POST / PUT のみ。プレーンオブジェクトは Content-Type と秘匿パラメータ有無に応じて処理） */
  body?: string | Record<string, unknown> | URLSearchParams | null;
  /** キャンセル用 AbortSignal */
  signal?: AbortSignal;
}

export interface SecretProxyUploadData {
  format: 'RAW';
  value: Blob;
}

export type ProxyTupleResponse = [string, number, Record<string, string>];

export interface SecretProxyTransport {
  proxy(
    url: string,
    method: ProxyHttpMethod,
    headers: Record<string, string>,
    data: Record<string, unknown> | string
  ): Promise<ProxyTupleResponse>;
  upload(
    url: string,
    method: ProxyUploadMethod,
    headers: Record<string, string>,
    data: SecretProxyUploadData
  ): Promise<ProxyTupleResponse>;
}

export interface RibbitSecretProxyApi {
  readonly version: string;
  listProfiles(): readonly SecretProxyProfileSummary[];
  hasProfile(profileKey: string): boolean;
  fetch(input: string | URL | Request, init?: RequestInit): Promise<Response>;
  request(profileKey: string, init?: SecretProxyRequestInit): Promise<Response>;
  proxy(
    url: string,
    method: ProxyHttpMethod,
    headers?: Record<string, string>,
    data?: Record<string, unknown> | string
  ): Promise<ProxyTupleResponse>;
  upload(
    url: string,
    method: ProxyUploadMethod,
    headers: Record<string, string>,
    data: SecretProxyUploadData
  ): Promise<ProxyTupleResponse>;
}

interface NormalizedRule {
  readonly key: string;
  readonly memo: string;
  readonly urlPrefix: string;
  readonly methods: readonly ProxyHttpMethod[];
  readonly headerNames: readonly string[];
  readonly dataKeys: readonly string[];
}

const FORBIDDEN_HEADER_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

function isProxyHttpMethod(value: string): value is ProxyHttpMethod {
  return (PROXY_HTTP_METHODS as readonly string[]).includes(value);
}

function isProxyUploadMethod(value: string): value is ProxyUploadMethod {
  return (PROXY_UPLOAD_METHODS as readonly string[]).includes(value);
}

function normalizeMethod(rawMethod: unknown, fallback: ProxyHttpMethod): ProxyHttpMethod {
  if (rawMethod === undefined) {
    return fallback;
  }
  if (typeof rawMethod !== 'string') {
    throw new SecretProxyError(
      'INVALID_ARGUMENT',
      'HTTPメソッドは文字列（GET / POST / PUT / DELETE）で指定してください。'
    );
  }
  const upper = rawMethod.trim().toUpperCase();
  if (!isProxyHttpMethod(upper)) {
    throw new SecretProxyError(
      'UNSUPPORTED_METHOD',
      `未対応のHTTPメソッドです: ${upper}（GET / POST / PUT / DELETE のみ利用可能です）`
    );
  }
  return upper;
}

function normalizeUploadMethod(rawMethod: unknown): ProxyUploadMethod {
  if (typeof rawMethod !== 'string') {
    throw new SecretProxyError(
      'INVALID_ARGUMENT',
      'upload のHTTPメソッドは文字列（POST / PUT）で指定してください。'
    );
  }
  const upper = rawMethod.trim().toUpperCase();
  if (!isProxyUploadMethod(upper)) {
    throw new SecretProxyError(
      'UNSUPPORTED_METHOD',
      `upload で未対応のHTTPメソッドです: ${upper}（POST / PUT のみ利用可能です）`
    );
  }
  return upper;
}

function normalizeHeaders(headersInit?: HeadersInit): Record<string, string> {
  const result: Record<string, string> = Object.create(null);
  if (!headersInit) {
    return result;
  }

  const setHeader = (key: string, value: string) => {
    const trimmedKey = key.trim();
    if (!trimmedKey || FORBIDDEN_HEADER_KEYS.has(trimmedKey.toLowerCase())) {
      return;
    }
    result[trimmedKey] = String(value);
  };

  if (headersInit instanceof Headers) {
    headersInit.forEach((value, key) => {
      setHeader(key, value);
    });
  } else if (Array.isArray(headersInit)) {
    for (const entry of headersInit) {
      if (Array.isArray(entry) && entry.length >= 2) {
        setHeader(String(entry[0]), String(entry[1]));
      }
    }
  } else if (typeof headersInit === 'object') {
    for (const [key, value] of Object.entries(headersInit)) {
      if (value !== undefined && value !== null) {
        setHeader(key, String(value));
      }
    }
  }

  return { ...result };
}

function getHeaderIgnoreCase(headers: Record<string, string>, target: string): string | undefined {
  const lowerTarget = target.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lowerTarget) {
      return value;
    }
  }
  return undefined;
}

function hasHeaderIgnoreCase(headers: Record<string, string>, target: string): boolean {
  return getHeaderIgnoreCase(headers, target) !== undefined;
}

function isJsonContentType(contentType: string): boolean {
  const mime = contentType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  return mime === 'application/json' || mime.endsWith('+json');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function toFetchResponse(tuple: ProxyTupleResponse): Response {
  const [body, status, rawHeaders] = tuple;
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    throw new SecretProxyError(
      'PROXY_ERROR',
      `プロキシから無効なHTTPステータスコードが返却されました: ${String(status)}`
    );
  }

  const headers = new Headers();
  if (rawHeaders && typeof rawHeaders === 'object') {
    for (const [key, value] of Object.entries(rawHeaders)) {
      if (FORBIDDEN_HEADER_KEYS.has(key.toLowerCase())) {
        continue;
      }
      try {
        headers.append(key, String(value));
      } catch {
        // 無効なレスポンスヘッダーはスキップして Response 生成を継続する
      }
    }
  }

  const responseBody = NULL_BODY_STATUSES.has(status) ? null : body;
  return new Response(responseBody, { status, headers });
}

function createAbortError(): SecretProxyError {
  return new SecretProxyError('ABORTED', 'リクエストがキャンセルされました。');
}

async function runWithAbortSignal<T>(
  task: () => Promise<T>,
  signal?: AbortSignal | null
): Promise<T> {
  if (!signal) {
    return task();
  }
  if (signal.aborted) {
    throw createAbortError();
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });

    let promise: Promise<T>;
    try {
      promise = task();
    } catch (error) {
      signal.removeEventListener('abort', onAbort);
      reject(error);
      return;
    }

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

function normalizeRules(conditions: readonly PluginCondition[]): readonly NormalizedRule[] {
  const rules: NormalizedRule[] = [];
  const seenKeys = new Set<string>();

  for (const condition of conditions) {
    if (!condition.enabled) {
      continue;
    }
    const key = condition.profileKey.trim();
    if (!key || seenKeys.has(key)) {
      continue;
    }
    if (!condition.methods.length) {
      continue;
    }

    let urlPrefix: string;
    try {
      urlPrefix = normalizeUrlPrefix(condition.urlPrefix);
    } catch {
      continue;
    }

    const methods = Array.from(new Set(condition.methods));
    seenKeys.add(key);
    rules.push(
      Object.freeze({
        key,
        memo: condition.memo,
        urlPrefix,
        methods: Object.freeze(methods),
        headerNames: Object.freeze([...condition.secretHeaderNames]),
        dataKeys: Object.freeze([...condition.secretDataKeys]),
      })
    );
  }

  // URL プレフィックスの長い順で評価できるように並べる
  rules.sort((a, b) => b.urlPrefix.length - a.urlPrefix.length);
  return Object.freeze(rules);
}

/**
 * kintone の `kintone.plugin.app.proxy` / `proxy.upload` へ委譲する本番トランスポートを生成する。
 * 初期化時点の関数参照をクロージャ内に退避し、後からのモンキーパッチによる乗っ取りを防ぐ。
 * 秘匿情報のログ出力を避けるためデバッグ出力は一切行わない。
 */
export function createKintoneProxyTransport(pluginId: string): SecretProxyTransport {
  const appNamespace = typeof kintone !== 'undefined' ? kintone.plugin?.app : undefined;
  const capturedProxy =
    typeof appNamespace?.proxy === 'function' ? appNamespace.proxy.bind(appNamespace) : null;
  const capturedUpload =
    typeof appNamespace?.proxy?.upload === 'function'
      ? appNamespace.proxy.upload.bind(appNamespace.proxy)
      : null;

  const formatTransportError = (error: unknown): SecretProxyError => {
    if (error instanceof SecretProxyError) {
      return error;
    }
    const detail =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : '外部APIへのプロキシ通信に失敗しました。';
    return new SecretProxyError('PROXY_ERROR', detail);
  };

  return {
    async proxy(url, method, headers, data) {
      if (!capturedProxy) {
        throw new SecretProxyError(
          'PROXY_UNAVAILABLE',
          'kintone.plugin.app.proxy が利用できない環境です。'
        );
      }
      try {
        const result = (await capturedProxy(
          pluginId,
          url,
          method,
          headers,
          data
        )) as ProxyTupleResponse;
        return result;
      } catch (error) {
        throw formatTransportError(error);
      }
    },
    async upload(url, method, headers, data) {
      if (!capturedUpload) {
        throw new SecretProxyError(
          'PROXY_UNAVAILABLE',
          'kintone.plugin.app.proxy.upload が利用できない環境です。'
        );
      }
      try {
        const result = (await capturedUpload(
          pluginId,
          url,
          method,
          headers,
          data
        )) as ProxyTupleResponse;
        return result;
      } catch (error) {
        throw formatTransportError(error);
      }
    },
  };
}

/**
 * `window.ribbitSecretProxy` として公開する API インスタンスを生成する。
 */
export function createSecretProxyApi(options: {
  conditions: readonly PluginCondition[];
  transport: SecretProxyTransport;
  version: string;
}): RibbitSecretProxyApi {
  const rules = normalizeRules(options.conditions);
  const rulesByKey = new Map<string, NormalizedRule>(rules.map((rule) => [rule.key, rule]));

  const profileSummaries: readonly SecretProxyProfileSummary[] = Object.freeze(
    rules.map((rule) =>
      Object.freeze({
        key: rule.key,
        memo: rule.memo,
        urlPrefix: rule.urlPrefix,
        methods: rule.methods,
        headerNames: rule.headerNames,
        dataKeys: rule.dataKeys,
      })
    )
  );

  /**
   * kintone サーバー側と同じ「単純文字列前方一致」で該当し得るすべての有効ルールを取得する。
   * kintone では前方一致した複数設定の異なるキーが併用され得るため、
   * 複数一致した場合はシークレット混在を防ぐため通信を拒否する。
   */
  const findKintoneMatchedRules = (
    normalizedUrl: string,
    method: ProxyHttpMethod
  ): readonly NormalizedRule[] => {
    return rules.filter(
      (rule) => rule.methods.includes(method) && normalizedUrl.startsWith(rule.urlPrefix)
    );
  };

  /**
   * 境界安全ホワイトリスト判定に加え、kintone サーバー側で単純文字列前方一致するルールが
   * 期待する単一プロファイルのみであることを検証する。
   * これにより、`/v1` 登録時に `/v10/public` へ `/v1` のシークレットが誤適用される事故や、
   * `/v1` と `/v1/reports` の共存によるシークレット混在・越境事故を防止する。
   */
  const assertAllowedEndpoint = (
    rawUrl: string,
    method: ProxyHttpMethod,
    expectedRule?: NormalizedRule
  ): { normalizedUrl: string; rule: NormalizedRule } => {
    let normalizedUrl: string;
    try {
      normalizedUrl = normalizeRequestUrl(rawUrl);
    } catch (error) {
      const message = error instanceof Error ? error.message : '無効なURLです。';
      throw new SecretProxyError('INVALID_URL', message);
    }

    const boundaryMatched = expectedRule
      ? expectedRule.methods.includes(method) &&
        isUrlAllowedByPrefix(normalizedUrl, expectedRule.urlPrefix)
        ? expectedRule
        : undefined
      : rules.find(
          (rule) =>
            rule.methods.includes(method) && isUrlAllowedByPrefix(normalizedUrl, rule.urlPrefix)
        );

    if (!boundaryMatched) {
      throw new SecretProxyError(
        'FORBIDDEN_ENDPOINT',
        `許可されていないエンドポイントまたはメソッドです: ${method} ${normalizedUrl}`
      );
    }

    const kintoneMatchedRules = findKintoneMatchedRules(normalizedUrl, method);
    if (kintoneMatchedRules.length > 1) {
      throw new SecretProxyError(
        'FORBIDDEN_ENDPOINT',
        `複数プロファイルのURL前方一致が競合しシークレットが混在する恐れがあるためリクエストを拒否しました: ${method} ${normalizedUrl}`
      );
    }

    const kintoneEffectiveRule = kintoneMatchedRules[0];
    if (!kintoneEffectiveRule || kintoneEffectiveRule.key !== boundaryMatched.key) {
      throw new SecretProxyError(
        'FORBIDDEN_ENDPOINT',
        `別プロファイルのシークレットが適用されるURLのためリクエストを拒否しました: ${method} ${normalizedUrl}`
      );
    }

    return { normalizedUrl, rule: boundaryMatched };
  };

  /**
   * kintone 公式仕様上、POST / PUT の秘匿パラメータ（setProxyConfig data）は
   * リクエストボディがオブジェクトの場合のみ付与される。
   * 秘匿パラメータを持つプロファイルで文字列等の非オブジェクトボディが指定された場合は、
   * シークレット未付与のまま通信されるのを防ぐため明示的に拒否する。
   */
  const assertSecretDataBodySupported = (
    rule: NormalizedRule,
    method: ProxyHttpMethod,
    data: unknown,
    apiName: 'proxy' | 'fetch' | 'request'
  ): void => {
    if (rule.dataKeys.length === 0 || (method !== 'POST' && method !== 'PUT')) {
      return;
    }
    if (isPlainObject(data)) {
      return;
    }
    if (apiName === 'fetch') {
      throw new SecretProxyError(
        'INVALID_ARGUMENT',
        `プロファイル "${rule.key}" には秘匿パラメータが設定されているため、ボディ付きの fetch()（${method}）では秘匿パラメータが付与されません。request() または proxy() でプレーンオブジェクトのボディを指定してください。`
      );
    }
    throw new SecretProxyError(
      'INVALID_ARGUMENT',
      `プロファイル "${rule.key}" には秘匿パラメータが設定されているため、${method} リクエストのボディはプレーンオブジェクトのみ指定できます（文字列や URLSearchParams では秘匿パラメータが付与されません）。`
    );
  };

  const api: RibbitSecretProxyApi = {
    version: options.version,

    listProfiles() {
      return profileSummaries;
    },

    hasProfile(profileKey: string) {
      if (typeof profileKey !== 'string') {
        return false;
      }
      return rulesByKey.has(profileKey.trim());
    },

    async proxy(url, method, headers = {}, data = {}) {
      if (typeof url !== 'string') {
        throw new SecretProxyError('INVALID_ARGUMENT', 'url は文字列で指定してください。');
      }
      const normalizedMethod = normalizeMethod(method, 'GET');
      const { normalizedUrl, rule } = assertAllowedEndpoint(url, normalizedMethod);
      const safeHeaders = normalizeHeaders(headers);
      const safeData = data ?? {};
      assertSecretDataBodySupported(rule, normalizedMethod, safeData, 'proxy');
      return options.transport.proxy(normalizedUrl, normalizedMethod, safeHeaders, safeData);
    },

    async upload(url, method, headers, data) {
      if (typeof url !== 'string') {
        throw new SecretProxyError('INVALID_ARGUMENT', 'url は文字列で指定してください。');
      }
      const normalizedMethod = normalizeUploadMethod(method);
      if (
        !data ||
        typeof data !== 'object' ||
        data.format !== 'RAW' ||
        !(data.value instanceof Blob)
      ) {
        throw new SecretProxyError(
          'INVALID_ARGUMENT',
          'upload の data は { format: "RAW", value: Blob } 形式で指定してください。'
        );
      }
      const { normalizedUrl } = assertAllowedEndpoint(url, normalizedMethod);
      const safeHeaders = normalizeHeaders(headers);
      return options.transport.upload(normalizedUrl, normalizedMethod, safeHeaders, data);
    },

    async fetch(input, init) {
      const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
      if (signal?.aborted) {
        throw createAbortError();
      }

      let rawUrl: string;
      let baseMethod = 'GET';
      let baseHeaders: Record<string, string> = {};

      if (input instanceof Request) {
        rawUrl = input.url;
        baseMethod = input.method || 'GET';
        baseHeaders = normalizeHeaders(input.headers);
      } else if (input instanceof URL) {
        rawUrl = input.toString();
      } else if (typeof input === 'string') {
        rawUrl = input;
      } else {
        throw new SecretProxyError(
          'INVALID_ARGUMENT',
          'input は string / URL / Request のいずれかで指定してください。'
        );
      }

      // ホワイトリスト検証を Request ボディ読み取りより先に実行する
      const method = normalizeMethod(init?.method ?? baseMethod, 'GET');
      const { normalizedUrl, rule } = assertAllowedEndpoint(rawUrl, method);

      // 標準 Fetch 仕様通り、init.headers が指定された場合は Request.headers を置換する
      const resolvedHeaders =
        init?.headers !== undefined ? normalizeHeaders(init.headers) : baseHeaders;

      let requestBodyFromInput: string | undefined;
      if (input instanceof Request && init?.body === undefined && input.body !== null) {
        requestBodyFromInput = await runWithAbortSignal(() => input.clone().text(), signal);
      }

      // 非同期のボディ読み取り中にキャンセルされていた場合、プロキシ通信を開始せずに中断する
      if (signal?.aborted) {
        throw createAbortError();
      }

      let proxyData: Record<string, unknown> | string = {};
      const rawBody = init?.body !== undefined ? init.body : requestBodyFromInput;

      if (rawBody !== undefined && rawBody !== null) {
        if (typeof rawBody === 'string') {
          proxyData = rawBody;
        } else if (rawBody instanceof URLSearchParams) {
          proxyData = rawBody.toString();
          if (!hasHeaderIgnoreCase(resolvedHeaders, 'Content-Type')) {
            resolvedHeaders['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
          }
        } else {
          throw new SecretProxyError(
            'INVALID_ARGUMENT',
            'fetch の body は文字列または URLSearchParams のみ対応しています。バイナリ送信には upload() を使用してください。'
          );
        }
      }

      assertSecretDataBodySupported(rule, method, proxyData, 'fetch');

      const tuple = await runWithAbortSignal(
        () => options.transport.proxy(normalizedUrl, method, resolvedHeaders, proxyData),
        signal
      );
      return toFetchResponse(tuple);
    },

    async request(profileKey, init) {
      if (typeof profileKey !== 'string' || !profileKey.trim()) {
        throw new SecretProxyError('INVALID_ARGUMENT', 'profileKey を指定してください。');
      }
      const rule = rulesByKey.get(profileKey.trim());
      if (!rule) {
        throw new SecretProxyError(
          'PROFILE_NOT_FOUND',
          `有効なプロファイルが見つかりません: ${profileKey}`
        );
      }

      const signal = init?.signal;
      if (signal?.aborted) {
        throw createAbortError();
      }

      const defaultMethod: ProxyHttpMethod =
        rule.methods.length === 1
          ? (rule.methods[0] ?? 'GET')
          : rule.methods.includes('GET')
            ? 'GET'
            : (rule.methods[0] ?? 'GET');
      const method = normalizeMethod(init?.method, defaultMethod);

      if (!rule.methods.includes(method)) {
        throw new SecretProxyError(
          'FORBIDDEN_ENDPOINT',
          `プロファイル "${rule.key}" では ${method} メソッドが許可されていません。`
        );
      }

      let resolvedUrl: string;
      try {
        resolvedUrl = resolveProfileUrl(rule.urlPrefix, init?.path, init?.query);
      } catch (error) {
        if (error instanceof UrlValidationError) {
          throw new SecretProxyError(
            error.code === 'PREFIX_MISMATCH' ? 'FORBIDDEN_ENDPOINT' : 'INVALID_URL',
            error.message
          );
        }
        throw new SecretProxyError('INVALID_URL', 'URLの解決に失敗しました。');
      }

      // 指定プロファイル自身の許可検証に加え、別プロファイルのシークレットが前方一致しないことを保証する
      const { normalizedUrl } = assertAllowedEndpoint(resolvedUrl, method, rule);

      const headers = normalizeHeaders(init?.headers);
      let proxyData: Record<string, unknown> | string = {};
      const body = init?.body;

      if (body !== undefined && body !== null) {
        if (method === 'GET' || method === 'DELETE') {
          throw new SecretProxyError(
            'INVALID_ARGUMENT',
            `${method} リクエストでは body を指定できません。クエリパラメータには query オプションを使用してください。`
          );
        }

        if (typeof body === 'string') {
          proxyData = body;
        } else if (body instanceof URLSearchParams) {
          proxyData = body.toString();
          if (!hasHeaderIgnoreCase(headers, 'Content-Type')) {
            headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
          }
        } else if (isPlainObject(body)) {
          const explicitContentType = getHeaderIgnoreCase(headers, 'Content-Type');
          if (explicitContentType === undefined) {
            headers['Content-Type'] = 'application/json';
            // 秘匿パラメータ（setProxyConfig data）がある場合は kintone 側でのマージのためオブジェクトのまま渡す
            proxyData = rule.dataKeys.length > 0 ? body : JSON.stringify(body);
          } else if (isJsonContentType(explicitContentType) && rule.dataKeys.length === 0) {
            proxyData = JSON.stringify(body);
          } else {
            // application/x-www-form-urlencoded 等、または秘匿パラメータ併用時はオブジェクトのまま渡す
            proxyData = body;
          }
        } else {
          throw new SecretProxyError(
            'INVALID_ARGUMENT',
            'request の body は string / プレーンオブジェクト / URLSearchParams のみ対応しています。'
          );
        }
      }

      assertSecretDataBodySupported(rule, method, proxyData, 'request');

      const tuple = await runWithAbortSignal(
        () => options.transport.proxy(normalizedUrl, method, headers, proxyData),
        signal
      );
      return toFetchResponse(tuple);
    },
  };

  return Object.freeze(api);
}
