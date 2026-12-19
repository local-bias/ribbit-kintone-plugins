export const PROFILE_KEY_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

/**
 * RFC 7230 HTTP ヘッダーフィールド名（token）パターン。
 */
export const HTTP_HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/**
 * パーセントエンコードされたパス区切り・ドットセグメント・バックスラッシュを検出するパターン。
 * WHATWG URL パーサは `%2e` / `%2f` / `%5c` をデコードせず残すため、
 * 送信先プロキシ等でのデコード後パストラバーサルを防止するために拒否する。
 */
const FORBIDDEN_ENCODED_PATH_PATTERN = /%2e|%2f|%5c|\\/i;

export type UrlValidationErrorCode =
  | 'EMPTY_URL'
  | 'INVALID_URL'
  | 'NON_HTTPS'
  | 'USERINFO_NOT_ALLOWED'
  | 'QUERY_NOT_ALLOWED'
  | 'HASH_NOT_ALLOWED'
  | 'SECRET_URL_NOT_ALLOWED'
  | 'PROTOCOL_RELATIVE_NOT_ALLOWED'
  | 'PREFIX_MISMATCH';

export class UrlValidationError extends Error {
  readonly code: UrlValidationErrorCode;

  constructor(code: UrlValidationErrorCode, message: string) {
    super(message);
    this.name = 'UrlValidationError';
    this.code = code;
  }
}

function extractRawPathPart(trimmedUrl: string): string {
  const withoutScheme = trimmedUrl.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const pathStart = withoutScheme.indexOf('/');
  if (pathStart === -1) {
    return '';
  }
  const rest = withoutScheme.slice(pathStart);
  const queryOrHashIndex = rest.search(/[?#]/);
  return queryOrHashIndex === -1 ? rest : rest.slice(0, queryOrHashIndex);
}

function assertSafePathname(rawUrl: string, pathname: string, contextLabel: string): void {
  const rawPathPart = extractRawPathPart(rawUrl);
  if (
    FORBIDDEN_ENCODED_PATH_PATTERN.test(rawPathPart) ||
    FORBIDDEN_ENCODED_PATH_PATTERN.test(pathname)
  ) {
    throw new UrlValidationError(
      'INVALID_URL',
      `${contextLabel}のパスにエンコードされたドット・区切り文字（%2e / %2f / %5c）やバックスラッシュは含められません。`
    );
  }
}

/**
 * URL パス自体に認証トークン等の秘密情報を含む既知のサービス（Incoming Webhook 等）を検出する。
 * ベース URL は通常設定・listProfiles()・設定エクスポート JSON に公開されるため、
 * URL 自体が秘密情報となるエンドポイントの登録を拒否する。
 */
export function isKnownSecretUrl(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const path = parsed.pathname.toLowerCase();

  // Slack Incoming Webhook / Workflow Webhook
  if (host === 'hooks.slack.com' || host === 'hooks.slack-gov.com') {
    return true;
  }

  // Discord Webhook
  if (
    (host === 'discord.com' ||
      host === 'discordapp.com' ||
      host.endsWith('.discord.com') ||
      host.endsWith('.discordapp.com')) &&
    /^\/api(?:\/v\d+)?\/webhooks(?:\/|$)/.test(path)
  ) {
    return true;
  }

  // Microsoft Teams / Power Automate Office Incoming Webhook
  if (host.endsWith('.webhook.office.com') || host.endsWith('.webhook.office365.com')) {
    return true;
  }

  // Telegram Bot API (パスに bot<token> を直接含む)
  if (host === 'api.telegram.org' && /^\/(?:file\/)?bot[^/]+(?:\/|$)/.test(path)) {
    return true;
  }

  // Zapier Catch Hook
  if (host === 'hooks.zapier.com' && path.startsWith('/hooks/catch/')) {
    return true;
  }

  // IFTTT Webhooks (パスに /with/key/<key> を含む)
  if (host === 'maker.ifttt.com' && path.includes('/with/key/')) {
    return true;
  }

  return false;
}

function assertNoSecretUrlPattern(parsed: URL): void {
  if (isKnownSecretUrl(parsed)) {
    throw new UrlValidationError(
      'SECRET_URL_NOT_ALLOWED',
      'URL自体に認証トークンが含まれる Webhook URL 等は、通常設定や listProfiles() に公開されるため登録できません。ヘッダーやパラメータで認証する API を利用してください。'
    );
  }
}

export interface NormalizeUrlPrefixOptions {
  /**
   * 旧バージョンで登録済みの既知秘密 URL をクリーンアップ対象として抽出する際のみ true を指定する。
   * 新規登録・更新・実行時検証では常に false（既定）で拒否する。
   */
  allowKnownSecretUrl?: boolean;
}

/**
 * 設定画面で登録するベース URL（前方一致プレフィックス）を検証・正規化する。
 * - `https://` のみ許可
 * - 認証情報（user:pass@）・クエリ（?）・フラグメント（#）は禁止
 * - エンコード済みトラバーサル文字（%2e / %2f / %5c）は禁止
 * - `new URL()` によりオリジンとパスを正規化する
 */
export function normalizeUrlPrefix(rawUrl: string, options?: NormalizeUrlPrefixOptions): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new UrlValidationError('EMPTY_URL', 'URLを入力してください。');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UrlValidationError('INVALID_URL', '有効なURL形式で入力してください。');
  }

  if (parsed.protocol !== 'https:') {
    throw new UrlValidationError('NON_HTTPS', 'URLは https:// で始まる必要があります。');
  }
  if (parsed.username || parsed.password) {
    throw new UrlValidationError(
      'USERINFO_NOT_ALLOWED',
      'URLに認証情報（user:pass@）は含められません。'
    );
  }
  if (parsed.search) {
    throw new UrlValidationError(
      'QUERY_NOT_ALLOWED',
      'ベースURLにクエリパラメータ（?）は含められません。秘匿パラメータ欄または呼び出し時に指定してください。'
    );
  }
  if (parsed.hash) {
    throw new UrlValidationError('HASH_NOT_ALLOWED', 'URLにフラグメント（#）は含められません。');
  }
  assertSafePathname(trimmed, parsed.pathname, 'ベースURL');
  if (!options?.allowKnownSecretUrl) {
    assertNoSecretUrlPattern(parsed);
  }

  return `${parsed.origin}${parsed.pathname}`;
}

/**
 * 実行時に呼び出されるリクエスト URL を検証・正規化する。
 * - `https://` のみ許可
 * - 認証情報（user:pass@）・フラグメント（#）・エンコード済みトラバーサル文字を禁止
 * - クエリパラメータは許可
 */
export function normalizeRequestUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new UrlValidationError('EMPTY_URL', 'リクエストURLが空です。');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UrlValidationError('INVALID_URL', '有効なリクエストURLではありません。');
  }

  if (parsed.protocol !== 'https:') {
    throw new UrlValidationError('NON_HTTPS', 'リクエストURLは https:// のみ利用できます。');
  }
  if (parsed.username || parsed.password) {
    throw new UrlValidationError(
      'USERINFO_NOT_ALLOWED',
      'リクエストURLに認証情報（user:pass@）は含められません。'
    );
  }
  if (parsed.hash) {
    throw new UrlValidationError(
      'HASH_NOT_ALLOWED',
      'リクエストURLにフラグメント（#）は含められません。'
    );
  }
  assertSafePathname(trimmed, parsed.pathname, 'リクエストURL');

  return parsed.toString();
}

/**
 * 正規化済み URL からオリジンを取得する。
 */
export function getUrlOrigin(normalizedUrl: string): string {
  return new URL(normalizedUrl).origin;
}

/**
 * 末尾スラッシュの有無を吸収した比較キーを返す（重複検証用）。
 * 例: `https://api.example.com/v1` と `https://api.example.com/v1/` を同一パスとして検知する。
 */
export function getCanonicalUrlPrefixKey(normalizedUrl: string): string {
  const parsed = new URL(normalizedUrl);
  const trimmedPath =
    parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname;
  return `${parsed.origin}${trimmedPath}`;
}

/**
 * kintone サーバー側の単純文字列前方一致において、2つの正規化済みベース URL が
 * 競合（一方が他方の文字列前方一致となる関係）するかを判定する。
 * 例: `/v1` と `/v1/`、`/v1` と `/v1/reports`、`/v1` と `/v10` はいずれも true。
 */
export function doUrlPrefixesOverlap(normalizedUrlA: string, normalizedUrlB: string): boolean {
  return normalizedUrlA.startsWith(normalizedUrlB) || normalizedUrlB.startsWith(normalizedUrlA);
}

/**
 * 正規化済みリクエスト URL が、許可されたベース URL プレフィックスに境界安全に一致するかを判定する。
 *
 * - オリジン（スキーム・ホスト・ポート）が完全一致すること（`.evil.com` 等の偽装を防止）
 * - パスはセグメント境界で前方一致すること（`/v1` が `/v10` に誤マッチするのを防止）
 * - `new URL()` により `..` 等のパストラバーサルは正規化後に判定され、`%2e`/`%2f`/`%5c` は事前拒否される
 */
export function isUrlAllowedByPrefix(requestUrl: string, urlPrefix: string): boolean {
  let req: URL;
  let prefix: URL;
  try {
    req = new URL(normalizeRequestUrl(requestUrl));
    prefix = new URL(normalizeUrlPrefix(urlPrefix));
  } catch {
    return false;
  }

  if (req.origin !== prefix.origin) {
    return false;
  }

  if (prefix.pathname === '/') {
    return true;
  }

  if (prefix.pathname.endsWith('/')) {
    return req.pathname.startsWith(prefix.pathname);
  }

  return req.pathname === prefix.pathname || req.pathname.startsWith(`${prefix.pathname}/`);
}

export type QueryInput =
  | Record<string, string | number | boolean | null | undefined>
  | URLSearchParams;

const SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * プロファイルの `urlPrefix` と任意の `path` / `query` から最終リクエスト URL を解決する。
 * パストラバーサル等で `urlPrefix` の外に出た場合は `UrlValidationError('PREFIX_MISMATCH')` を投げる。
 */
export function resolveProfileUrl(urlPrefix: string, path?: string, query?: QueryInput): string {
  const normalizedPrefix = normalizeUrlPrefix(urlPrefix);
  let targetUrl: URL;

  const trimmedPath = path?.trim() ?? '';
  if (!trimmedPath) {
    targetUrl = new URL(normalizedPrefix);
  } else if (trimmedPath.startsWith('//')) {
    throw new UrlValidationError(
      'PROTOCOL_RELATIVE_NOT_ALLOWED',
      'プロトコル相対URL（//...）は指定できません。'
    );
  } else if (SCHEME_PATTERN.test(trimmedPath)) {
    targetUrl = new URL(normalizeRequestUrl(trimmedPath));
  } else if (trimmedPath.startsWith('?')) {
    const base = new URL(normalizedPrefix);
    targetUrl = new URL(normalizeRequestUrl(`${base.origin}${base.pathname}${trimmedPath}`));
  } else {
    const baseWithSlash = normalizedPrefix.endsWith('/')
      ? normalizedPrefix
      : `${normalizedPrefix}/`;
    const relativePath = trimmedPath.replace(/^\/+/, '');
    targetUrl = new URL(normalizeRequestUrl(new URL(relativePath, baseWithSlash).toString()));
  }

  if (query) {
    if (query instanceof URLSearchParams) {
      query.forEach((value, key) => {
        targetUrl.searchParams.append(key, value);
      });
    } else {
      for (const [key, value] of Object.entries(query)) {
        if (value === null || value === undefined) {
          continue;
        }
        targetUrl.searchParams.append(key, String(value));
      }
    }
  }

  const resolved = targetUrl.toString();
  if (!isUrlAllowedByPrefix(resolved, normalizedPrefix)) {
    throw new UrlValidationError(
      'PREFIX_MISMATCH',
      `解決されたURLがプロファイルの許可URL範囲外です: ${resolved}`
    );
  }

  return resolved;
}

export function isValidProfileKey(key: string): boolean {
  return PROFILE_KEY_PATTERN.test(key.trim());
}

export function isValidHttpHeaderName(name: string): boolean {
  return HTTP_HEADER_NAME_PATTERN.test(name.trim());
}
