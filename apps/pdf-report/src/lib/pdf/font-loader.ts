import type { Font } from '@pdfme/common';
import { createIdbStore, type IdbStore } from '@repo/idb-cache';
import type { FontConfig, FontPreset } from '@/schema/plugin-config';

/**
 * クライアント完結PDF生成のための日本語フォント供給＆IndexedDBキャッシュ。
 *
 * 優先順位:
 *   1. 管理アプリの対象テンプレートレコードに添付されたカスタムフォント（TTF/OTF）
 *   2. 共通設定のカスタムフォントURL（httpsのみ許可）
 *   3. 既定プリセット（BIZ UDPゴシック / BIZ UDP明朝）の公開CDNフェッチ＋IndexedDBキャッシュ
 */

export const DEFAULT_FONT_DISPLAY_NAMES: Record<FontPreset, string> = {
  'noto-sans-jp': 'JP-Gothic',
  'noto-serif-jp': 'JP-Mincho',
};

/** 静的TTF（非バリアブル）の日本語ユニバーサルデザインフォント。公式タグでピン留め＋フォールバック */
const PRESET_FONT_URLS: Record<FontPreset, readonly string[]> = {
  'noto-sans-jp': [
    'https://cdn.jsdelivr.net/gh/googlefonts/morisawa-biz-ud-gothic@v1.051/fonts/ttf/BIZUDPGothic-Regular.ttf',
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/bizudpgothic/BIZUDPGothic-Regular.ttf',
  ],
  'noto-serif-jp': [
    'https://cdn.jsdelivr.net/gh/googlefonts/morisawa-biz-ud-mincho@v1.06/fonts/ttf/BIZUDPMincho-Regular.ttf',
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/bizudpmincho/BIZUDPMincho-Regular.ttf',
  ],
};

const FONT_CACHE_DB_NAME = 'kintone-plugin-pdf-report-fonts';
const FONT_CACHE_STORE_NAME = 'font-binaries';
const FONT_CACHE_KEY_PREFIX = 'font:v1:';
const FONT_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30日

type CachedFontEnvelope = {
  cachedAt: number;
  bytes: ArrayBuffer;
};

const defaultIdbStore = createIdbStore({
  dbName: FONT_CACHE_DB_NAME,
  storeName: FONT_CACHE_STORE_NAME,
});

const memoryCache = new Map<string, Uint8Array>();

const isCachedFontEnvelope = (raw: unknown): raw is CachedFontEnvelope =>
  typeof raw === 'object' &&
  raw !== null &&
  typeof (raw as CachedFontEnvelope).cachedAt === 'number' &&
  (raw as CachedFontEnvelope).bytes instanceof ArrayBuffer;

export const validateCustomFontUrl = (rawUrl: string): string | null => {
  const trimmed = rawUrl.trim();
  if (trimmed === '') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username !== '' || parsed.password !== '') return null;
    return parsed.href;
  } catch {
    return null;
  }
};

const fetchFontBytes = async (
  url: string,
  fetchImpl: typeof globalThis.fetch
): Promise<Uint8Array> => {
  const response = await fetchImpl(url, { mode: 'cors', credentials: 'omit' });
  if (!response.ok) {
    throw new Error(`フォントの取得に失敗しました (HTTP ${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 1024) {
    throw new Error('取得したフォントファイルが不正または空です');
  }
  return new Uint8Array(buffer);
};

export const loadCachedFontFromUrls = async (params: {
  cacheKey: string;
  urls: readonly string[];
  idbStore?: IdbStore;
  fetchImpl?: typeof globalThis.fetch;
  now?: () => number;
}): Promise<Uint8Array> => {
  const {
    cacheKey,
    urls,
    idbStore = defaultIdbStore,
    fetchImpl = globalThis.fetch.bind(globalThis),
    now = () => Date.now(),
  } = params;

  const fullKey = `${FONT_CACHE_KEY_PREFIX}${cacheKey}`;
  const inMemory = memoryCache.get(fullKey);
  if (inMemory) {
    return inMemory;
  }

  // IndexedDB キャッシュ参照（利用できない環境では静かにスキップ）
  try {
    const cached = await idbStore.get(fullKey);
    if (isCachedFontEnvelope(cached) && now() - cached.cachedAt < FONT_CACHE_TTL_MS) {
      const bytes = new Uint8Array(cached.bytes);
      memoryCache.set(fullKey, bytes);
      return bytes;
    }
  } catch {
    // IndexedDB利用不可時はネットワーク取得へフォールバック
  }

  let lastError: unknown = new Error('利用可能なフォントURLが指定されていません');
  for (const url of urls) {
    try {
      const bytes = await fetchFontBytes(url, fetchImpl);
      memoryCache.set(fullKey, bytes);
      const copy = new Uint8Array(bytes).buffer;
      await idbStore
        .put(fullKey, { cachedAt: now(), bytes: copy } satisfies CachedFontEnvelope)
        .catch(() => undefined);
      return bytes;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
};

/**
 * pdfme の Designer / generate に渡す Font マップを構築する。
 */
export const resolvePdfmeFonts = async (params: {
  fontConfig: FontConfig;
  customFontBytes?: Uint8Array | null;
  customFontName?: string;
  idbStore?: IdbStore;
  fetchImpl?: typeof globalThis.fetch;
}): Promise<{ font: Font; primaryFontName: string }> => {
  const { fontConfig, customFontBytes, customFontName, idbStore, fetchImpl } = params;

  // 1. 管理アプリ添付のカスタムフォントが最優先
  if (customFontBytes && customFontBytes.byteLength > 0) {
    const fontName = customFontName?.replace(/\.(ttf|otf)$/i, '').trim() || 'CustomFont';
    return {
      primaryFontName: fontName,
      font: {
        [fontName]: {
          data: new Uint8Array(customFontBytes),
          fallback: true,
        },
      },
    };
  }

  // 2. 共通設定のカスタムフォントURL
  const validCustomUrl = validateCustomFontUrl(fontConfig.customFontUrl);
  if (validCustomUrl) {
    const bytes = await loadCachedFontFromUrls({
      cacheKey: `url:${validCustomUrl}`,
      urls: [validCustomUrl],
      idbStore,
      fetchImpl,
    });
    return {
      primaryFontName: 'CustomUrlFont',
      font: {
        CustomUrlFont: {
          data: new Uint8Array(bytes),
          fallback: true,
        },
      },
    };
  }

  // 3. 既定日本語フォントプリセット（CDN + IndexedDBキャッシュ）
  const preset = fontConfig.defaultPreset;
  const primaryFontName = DEFAULT_FONT_DISPLAY_NAMES[preset];
  const bytes = await loadCachedFontFromUrls({
    cacheKey: `preset:${preset}`,
    urls: PRESET_FONT_URLS[preset],
    idbStore,
    fetchImpl,
  });

  return {
    primaryFontName,
    font: {
      [primaryFontName]: {
        data: new Uint8Array(bytes),
        fallback: true,
      },
    },
  };
};

export const clearMemoryFontCache = (): void => {
  memoryCache.clear();
};
