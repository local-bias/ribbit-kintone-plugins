import { createKetch } from '@konomi-app/ketch';
import { URL_PLUGIN_CDN, URL_RELEASE_PAGE } from '@repo/constants';
import { commonUi, useTranslations } from './i18n';

const VERSION_PATTERN = /^\d{1,9}(?:\.\d{1,9})*$/;
const PLUGIN_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
const KINTONE_PLUGIN_ID_PATTERN = /^[a-p]{32}$/;
const DEFAULT_PLUGIN_ID_PREFIX = 'ribbit-kintone-plugin-';

export type PluginVersionMeta = {
  id?: string;
  key?: string;
  pluginReleasePageUrl?: string;
  manifest?: {
    base?: {
      version?: number | string;
    };
    prod?: {
      config?: {
        js?: readonly string[];
      };
      desktop?: {
        js?: readonly string[];
      };
    };
  };
};

export type PluginUpdateCheckResult = {
  readonly hasUpdate: boolean;
  readonly currentVersion: string | null;
  readonly latestVersion: string | null;
};

export type PluginUpdateNoticeLabels = {
  readonly title: string;
  readonly description: string;
  readonly actionLabel: string;
};

type KintoneLike = {
  $PLUGIN_ID?: unknown;
  proxy?: unknown;
  getLoginUser?: () => { language?: string } | null | undefined;
  api?: {
    (path: string, method: string, params: Record<string, unknown>): Promise<unknown>;
    url?: (path: string, detectGuestSpace?: boolean) => string;
  };
};

const INITIAL_UPDATE_RESULT: PluginUpdateCheckResult = Object.freeze({
  hasUpdate: false,
  currentVersion: null,
  latestVersion: null,
});

function getKintoneGlobal(): KintoneLike | null {
  const candidate = (globalThis as { kintone?: unknown }).kintone;
  if (typeof candidate === 'object' && candidate !== null) {
    return candidate as KintoneLike;
  }
  return null;
}

/**
 * kintone プラグイン仕様上 `kintone.$PLUGIN_ID` はスクリプト同期評価時に退避する必要があるため、
 * モジュール読み込み時点で即座にキャプチャしておく。
 */
const CAPTURED_KINTONE_PLUGIN_ID: string | null = (() => {
  const raw = getKintoneGlobal()?.$PLUGIN_ID;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return null;
})();

function getPluginIdFromConfigUrl(): string | null {
  try {
    const search = (globalThis as { location?: { search?: unknown } }).location?.search;
    if (typeof search !== 'string' || search.length === 0) {
      return null;
    }
    const candidate = new URLSearchParams(search).get('pluginId')?.trim();
    if (candidate && KINTONE_PLUGIN_ID_PATTERN.test(candidate)) {
      return candidate;
    }
  } catch {
    // 非ブラウザ環境や不正 URL では無視する
  }
  return null;
}

function resolveRuntimePluginId(explicitPluginId?: string): string | null {
  if (typeof explicitPluginId === 'string') {
    const trimmed = explicitPluginId.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  const current = getKintoneGlobal()?.$PLUGIN_ID;
  if (typeof current === 'string') {
    const trimmed = current.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  if (CAPTURED_KINTONE_PLUGIN_ID) {
    return CAPTURED_KINTONE_PLUGIN_ID;
  }
  return getPluginIdFromConfigUrl();
}

function getKintoneLanguage(): string {
  try {
    return getKintoneGlobal()?.getLoginUser?.()?.language ?? 'ja';
  } catch {
    return 'ja';
  }
}

function normalizeVersion(version: unknown): string | null {
  if (typeof version !== 'string' && typeof version !== 'number') {
    return null;
  }
  const trimmed = String(version).trim();
  return VERSION_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * ドット区切りの数値バージョンを比較する。
 * `a > b` なら `1`、`a < b` なら `-1`、同等なら `0`、いずれかが不正形式なら `null` を返す。
 */
export function comparePluginVersions(a: string, b: string): -1 | 0 | 1 | null {
  const normalizedA = normalizeVersion(a);
  const normalizedB = normalizeVersion(b);
  if (!normalizedA || !normalizedB) {
    return null;
  }
  const partsA = normalizedA.split('.').map((segment) => Number.parseInt(segment, 10));
  const partsB = normalizedB.split('.').map((segment) => Number.parseInt(segment, 10));
  const length = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < length; i++) {
    const segA = partsA[i] ?? 0;
    const segB = partsB[i] ?? 0;
    if (segA > segB) return 1;
    if (segA < segB) return -1;
  }
  return 0;
}

/**
 * `latestVersion` が `currentVersion` より新しい場合のみ `true` を返す。
 */
export function isNewerPluginVersion(latestVersion: string, currentVersion: string): boolean {
  return comparePluginVersions(latestVersion, currentVersion) === 1;
}

/**
 * `plugin.config.mjs` 相当のメタ情報から CDN 配布キーを解決する。
 */
export function resolvePluginKey(config: PluginVersionMeta | null | undefined): string | null {
  if (!config) {
    return null;
  }
  if (typeof config.key === 'string') {
    const trimmed = config.key.trim();
    if (PLUGIN_KEY_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }

  const cdnPrefix = `${URL_PLUGIN_CDN.replace(/\/+$/, '')}/`;
  const assetUrls = [
    ...(config.manifest?.prod?.config?.js ?? []),
    ...(config.manifest?.prod?.desktop?.js ?? []),
  ];
  for (const url of assetUrls) {
    if (!url.startsWith(cdnPrefix)) {
      continue;
    }
    const rest = url.slice(cdnPrefix.length);
    const match = /^([^/]+)\/(?:config|desktop)\.js(?:[?#].*)?$/.exec(rest);
    const key = match?.[1];
    if (key && key !== 'common' && PLUGIN_KEY_PATTERN.test(key)) {
      return key;
    }
  }

  if (typeof config.id === 'string' && config.id.startsWith(DEFAULT_PLUGIN_ID_PREFIX)) {
    const extracted = config.id.slice(DEFAULT_PLUGIN_ID_PREFIX.length).trim();
    if (PLUGIN_KEY_PATTERN.test(extracted)) {
      return extracted;
    }
  }

  return null;
}

/**
 * リリースページ URL を検証して解決する（既定・不正値フォールバック: `https://ribbit.konomi.app/kintone-plugin/`）。
 * `http:` / `https:` 以外のスキーム（`javascript:` 等）は拒否して既定 URL へフォールバックする。
 */
export function resolvePluginReleasePageUrl(config?: PluginVersionMeta | null): string {
  const raw = config?.pluginReleasePageUrl?.trim();
  if (!raw) {
    return URL_RELEASE_PAGE;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // 不正 URL は既定 URL へフォールバックする
  }
  return URL_RELEASE_PAGE;
}

/**
 * kintone 環境にインストールされているプラグインのバージョンを取得する。
 *
 * 通常版 ZIP は CDN から最新の `config.js` を読み込むため、バンドル埋め込みバージョンだけでは
 * インストール済み ZIP の古さを検知できない。`GET /k/v1/plugins.json` が利用できる場合は
 * 実インストール版を取得し、権限不足・制限環境・非対応環境ではバンドル埋め込みバージョン
 * （`fallbackVersion`）へ安全にフォールバックする。
 */
export async function getInstalledPluginVersion(
  fallbackVersion?: string | number,
  explicitPluginId?: string
): Promise<string | null> {
  const fallback = normalizeVersion(fallbackVersion);
  const kintoneObj = getKintoneGlobal();
  const runtimePluginId = resolveRuntimePluginId(explicitPluginId);

  if (kintoneObj && typeof kintoneObj.api === 'function' && runtimePluginId) {
    try {
      const endpoint =
        typeof kintoneObj.api.url === 'function'
          ? kintoneObj.api.url('/k/v1/plugins.json', false)
          : '/k/v1/plugins.json';
      const response = (await kintoneObj.api(endpoint, 'GET', {
        ids: [runtimePluginId],
      })) as {
        plugins?: Array<{ id?: unknown; version?: unknown }>;
      };
      const matched = response?.plugins?.find((plugin) => plugin.id === runtimePluginId);
      const installed = normalizeVersion(matched?.version);
      if (installed) {
        return installed;
      }
    } catch {
      // 権限不足・制限環境・非対応環境ではフォールバックを使用する
    }
  }

  return fallback;
}

/**
 * CDN（`https://kintone-plugin.konomi.app/<key>/version`）から最新バージョン文字列を取得する。
 *
 * プラグイン設定画面では `kintone.plugin.app.proxy` が利用できないため、
 * kintone 環境では `kintone.proxy` ベースの `createKetch()`（引数なし）を優先し、
 * CORS 制約を回避する。
 */
export async function fetchLatestPluginVersion(pluginKey: string): Promise<string | null> {
  const trimmedKey = pluginKey.trim();
  if (!PLUGIN_KEY_PATTERN.test(trimmedKey)) {
    return null;
  }

  const url = `${URL_PLUGIN_CDN.replace(/\/+$/, '')}/${encodeURIComponent(trimmedKey)}/version`;

  try {
    const kintoneObj = getKintoneGlobal();
    const response =
      kintoneObj && typeof kintoneObj.proxy === 'function'
        ? await createKetch()(url)
        : typeof fetch === 'function'
          ? await fetch(url)
          : null;

    if (!response?.ok) {
      return null;
    }
    return normalizeVersion(await response.text());
  } catch {
    return null;
  }
}

/**
 * インストール済みバージョンと CDN 最新バージョンを比較し、更新有無を返す。
 */
export async function checkPluginUpdate(params: {
  pluginKey: string;
  currentVersion?: string | number;
  installedVersion?: string;
  pluginId?: string;
}): Promise<PluginUpdateCheckResult> {
  const { pluginKey, currentVersion, installedVersion, pluginId } = params;
  const trimmedKey = pluginKey.trim();
  if (!PLUGIN_KEY_PATTERN.test(trimmedKey)) {
    return INITIAL_UPDATE_RESULT;
  }

  const [resolvedCurrent, latestVersion] = await Promise.all([
    installedVersion !== undefined
      ? Promise.resolve(normalizeVersion(installedVersion))
      : getInstalledPluginVersion(currentVersion, pluginId),
    fetchLatestPluginVersion(trimmedKey),
  ]);

  if (!resolvedCurrent || !latestVersion) {
    return {
      hasUpdate: false,
      currentVersion: resolvedCurrent,
      latestVersion,
    };
  }

  return {
    hasUpdate: isNewerPluginVersion(latestVersion, resolvedCurrent),
    currentVersion: resolvedCurrent,
    latestVersion,
  };
}

type UpdateCacheEntry = {
  snapshot: PluginUpdateCheckResult;
  promise: Promise<PluginUpdateCheckResult> | null;
  listeners: Set<() => void>;
};

const updateCache = new Map<string, UpdateCacheEntry>();

function buildCacheKey(
  pluginKey: string,
  currentVersion?: string | number,
  pluginId?: string
): string {
  const runtimeId = resolveRuntimePluginId(pluginId) ?? '';
  return `${pluginKey.trim()}::${normalizeVersion(currentVersion) ?? ''}::${runtimeId}`;
}

function getOrCreateCacheEntry(
  pluginKey: string,
  currentVersion?: string | number,
  pluginId?: string
): UpdateCacheEntry | null {
  const trimmedKey = pluginKey.trim();
  if (!PLUGIN_KEY_PATTERN.test(trimmedKey)) {
    return null;
  }
  const cacheKey = buildCacheKey(trimmedKey, currentVersion, pluginId);
  let entry = updateCache.get(cacheKey);
  if (!entry) {
    entry = {
      snapshot: INITIAL_UPDATE_RESULT,
      promise: null,
      listeners: new Set(),
    };
    updateCache.set(cacheKey, entry);
  }
  return entry;
}

/**
 * 同一セッション内で結果をキャッシュしつつプラグインの更新を確認する。
 */
export function checkPluginUpdateCached(params: {
  pluginKey: string;
  currentVersion?: string | number;
  pluginId?: string;
}): Promise<PluginUpdateCheckResult> {
  const entry = getOrCreateCacheEntry(params.pluginKey, params.currentVersion, params.pluginId);
  if (!entry) {
    return Promise.resolve(INITIAL_UPDATE_RESULT);
  }
  if (!entry.promise) {
    entry.promise = checkPluginUpdate(params)
      .catch(() => INITIAL_UPDATE_RESULT)
      .then((result) => {
        entry.snapshot = result;
        for (const listener of entry.listeners) {
          listener();
        }
        return result;
      });
  }
  return entry.promise;
}

/**
 * React の `useSyncExternalStore` 向けに、更新確認結果を購読する。
 * 購読開始時に未実行であれば非同期チェックを 1 回だけ起動する。
 */
export function subscribePluginUpdate(
  params: { pluginKey: string; currentVersion?: string | number; pluginId?: string } | null,
  listener: () => void
): () => void {
  if (!params) {
    return () => {};
  }
  const entry = getOrCreateCacheEntry(params.pluginKey, params.currentVersion, params.pluginId);
  if (!entry) {
    return () => {};
  }
  entry.listeners.add(listener);
  void checkPluginUpdateCached(params);
  return () => {
    entry.listeners.delete(listener);
  };
}

/**
 * React の `useSyncExternalStore` 向けに、現在の更新確認スナップショットを読み取り専用で返す。
 */
export function getPluginUpdateSnapshot(
  params: { pluginKey: string; currentVersion?: string | number; pluginId?: string } | null
): PluginUpdateCheckResult {
  if (!params) {
    return INITIAL_UPDATE_RESULT;
  }
  const trimmedKey = params.pluginKey.trim();
  if (!PLUGIN_KEY_PATTERN.test(trimmedKey)) {
    return INITIAL_UPDATE_RESULT;
  }
  const cacheKey = buildCacheKey(trimmedKey, params.currentVersion, params.pluginId);
  return updateCache.get(cacheKey)?.snapshot ?? INITIAL_UPDATE_RESULT;
}

/**
 * セッション内キャッシュを初期化する（主にテスト用）。
 */
export function clearPluginUpdateCheckCache(): void {
  updateCache.clear();
}

/**
 * プラグイン更新通知の多言語ラベルを返す。
 */
export function getPluginUpdateNoticeLabels(params: {
  currentVersion: string;
  latestVersion: string;
  lang?: string;
}): PluginUpdateNoticeLabels {
  const lang = params.lang ?? getKintoneLanguage();
  // biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
  const t = useTranslations({ ui: commonUi, lang, defaultLang: 'ja' });

  return {
    title: t('common.config.newVersion.title'),
    description: t(
      'common.config.newVersion.description',
      params.latestVersion,
      params.currentVersion
    ),
    actionLabel: t('common.config.newVersion.button'),
  };
}

/**
 * 指定された配布キーの最新バージョンが `currentVersion` より新しい場合のみ `true` を返す。
 */
export async function hasNewVersion(pluginKey: string, currentVersion: string): Promise<boolean> {
  const latestVersion = await fetchLatestPluginVersion(pluginKey);
  if (!latestVersion) {
    return false;
  }
  return isNewerPluginVersion(latestVersion, currentVersion);
}
