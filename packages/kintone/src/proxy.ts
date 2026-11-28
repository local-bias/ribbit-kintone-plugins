/**
 * kintone.plugin.app.proxy のラッパー
 *
 * fetch API に近いインターフェースで kintone proxy を使用できるようにします。
 *
 * @packageDocumentation
 */

/**
 * HTTP メソッド
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/**
 * proxyFetch のオプション
 */
export interface ProxyFetchOptions {
  /** HTTP メソッド（デフォルト: GET） */
  method?: HttpMethod;
  /** リクエストヘッダー */
  headers?: Record<string, string>;
  /** リクエストボディ（POST/PUT時に使用） */
  body?: unknown;
}

/**
 * proxyFetch のレスポンス
 *
 * fetch API の Response に近いインターフェースを提供します。
 */
export interface ProxyFetchResponse<T = unknown> {
  /** HTTP ステータスコード */
  status: number;
  /** ステータスコードが 200-299 の場合 true */
  ok: boolean;
  /** 生のレスポンスボディ（文字列） */
  body: string;
  /**
   * レスポンスボディを JSON としてパースします
   * @returns パースされた JSON オブジェクト
   * @throws パースに失敗した場合はエラーをスロー
   */
  json: () => T;
  /**
   * レスポンスボディをそのまま文字列として返します
   * @returns レスポンスボディの文字列
   */
  text: () => string;
}

/**
 * proxyFetch の設定
 */
export interface ProxyFetchConfig {
  /** kintone プラグイン ID */
  pluginId: string;
}

/**
 * ProxyFetcher のインターフェース
 */
export interface ProxyFetcher {
  /**
   * kintone proxy を使用して HTTP リクエストを送信します
   * @param url - リクエスト先 URL
   * @param options - リクエストオプション
   * @returns レスポンス
   */
  (url: string, options?: ProxyFetchOptions): Promise<ProxyFetchResponse>;
}

/**
 * レスポンスオブジェクトを生成します
 */
function createResponse<T = unknown>(body: string, status: number): ProxyFetchResponse<T> {
  return {
    status,
    ok: status >= 200 && status < 300,
    body,
    json: () => JSON.parse(body) as T,
    text: () => body,
  };
}

/**
 * kintone.plugin.app.proxy を fetch API に近いインターフェースでラップします
 *
 * @param pluginId - kintone プラグイン ID
 * @param url - リクエスト先 URL
 * @param options - リクエストオプション
 * @returns レスポンス
 *
 * @example
 * ```typescript
 * const response = await proxyFetch(kintone.$PLUGIN_ID, 'https://api.example.com/data', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: { key: 'value' },
 * });
 *
 * if (response.ok) {
 *   const data = response.json();
 *   console.log(data);
 * } else {
 *   console.error('Request failed:', response.status);
 * }
 * ```
 */
export async function proxyFetch<T = unknown>(
  pluginId: string,
  url: string,
  options: ProxyFetchOptions = {}
): Promise<ProxyFetchResponse<T>> {
  const { method = 'GET', headers = {}, body } = options;

  const [responseBody, statusCode] = await kintone.plugin.app.proxy(
    pluginId,
    url,
    method,
    headers,
    body ?? {}
  );

  return createResponse<T>(responseBody, statusCode);
}

/**
 * プラグイン ID を固定した ProxyFetcher を生成します
 *
 * 同じプラグインから複数回 proxy を呼び出す場合に便利です。
 *
 * @param config - 設定オブジェクト
 * @returns ProxyFetcher 関数
 *
 * @example
 * ```typescript
 * // fetcher を作成（プラグイン ID を固定）
 * const fetcher = createProxyFetcher({ pluginId: kintone.$PLUGIN_ID });
 *
 * // 以降は URL とオプションのみで呼び出し可能
 * const response1 = await fetcher('https://api.example.com/users');
 * const response2 = await fetcher('https://api.example.com/items', {
 *   method: 'POST',
 *   body: { name: 'new item' },
 * });
 * ```
 */
export function createProxyFetcher(config: ProxyFetchConfig): ProxyFetcher {
  const { pluginId } = config;

  return async function fetcher<T = unknown>(
    url: string,
    options?: ProxyFetchOptions
  ): Promise<ProxyFetchResponse<T>> {
    return proxyFetch<T>(pluginId, url, options);
  };
}
