export const MAX_CACHE_ENTRIES = 20;
export const MAX_CACHE_BYTES = 50 * 1024 * 1024; // 50 MiB

const blobCache = new Map<string, Blob>();
let cachedTotalBytes = 0;

function buildFileEndpointPath(guestSpaceId?: number | string): string {
  const guestPath =
    guestSpaceId !== undefined && guestSpaceId !== ''
      ? `/guest/${encodeURIComponent(String(guestSpaceId))}`
      : '';
  return `/k${guestPath}/v1/file.json`;
}

function getCacheKey(fileKey: string, guestSpaceId?: number | string): string {
  return `${guestSpaceId ?? ''}::${fileKey}`;
}

function deleteCachedEntry(cacheKey: string): void {
  const existing = blobCache.get(cacheKey);
  if (!existing) {
    return;
  }
  blobCache.delete(cacheKey);
  cachedTotalBytes = Math.max(0, cachedTotalBytes - existing.size);
}

function setCachedBlob(cacheKey: string, blob: Blob): void {
  if (blob.size > MAX_CACHE_BYTES) {
    // 単体で上限を超える大容量ファイルはキャッシュせず、都度取得に委ねる
    deleteCachedEntry(cacheKey);
    return;
  }

  deleteCachedEntry(cacheKey);

  while (
    blobCache.size >= MAX_CACHE_ENTRIES ||
    (blobCache.size > 0 && cachedTotalBytes + blob.size > MAX_CACHE_BYTES)
  ) {
    const oldestKey = blobCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    deleteCachedEntry(oldestKey);
  }

  blobCache.set(cacheKey, blob);
  cachedTotalBytes += blob.size;
}

export function clearDownloadCache(): void {
  blobCache.clear();
  cachedTotalBytes = 0;
}

export type DownloadAttachmentFileParams = {
  fileKey: string;
  guestSpaceId?: number | string;
  debug?: boolean;
};

/**
 * kintone REST API (`/k/v1/file.json`) から添付ファイルを安全にダウンロードします。
 *
 * 注意: `@konomi-app/kintone-utilities` の `downloadFile` は `fileKey` を URL エンコードせず、
 * また `response.ok` を検証しない（HTTP 4xx/5xx のエラー JSON をそのまま Blob として返す）ため、
 * 外部連携 API からの任意入力を安全に扱う目的で本関数から直接 `fetch` を実行しています。
 *
 * - `URLSearchParams` で `fileKey` を確実に URL エンコードします
 * - HTTP ステータスが 2xx 以外の場合はエラーをスローします
 * - 成功した Blob のみ件数上限（20 件）および総バイト数上限（50 MiB）付きでキャッシュします
 */
export async function downloadAttachmentFile(params: DownloadAttachmentFileParams): Promise<Blob> {
  const { fileKey, guestSpaceId, debug = false } = params;
  const cacheKey = getCacheKey(fileKey, guestSpaceId);
  const cached = blobCache.get(cacheKey);
  if (cached) {
    // 最近参照されたエントリとして末尾へ移動する
    blobCache.delete(cacheKey);
    blobCache.set(cacheKey, cached);
    return cached;
  }

  const endpoint = buildFileEndpointPath(guestSpaceId);
  const query = new URLSearchParams({ fileKey }).toString();
  const response = await fetch(`${endpoint}?${query}`, {
    method: 'GET',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });

  if (!response.ok) {
    throw new Error(`添付ファイルのダウンロードに失敗しました (status: ${response.status})`);
  }

  const blob = await response.blob();
  setCachedBlob(cacheKey, blob);
  if (debug) {
    console.log('📄 file downloaded', { fileKey, blob });
  }
  return blob;
}
