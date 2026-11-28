import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectPluginZip } from './pack';
import { sha256Hex } from './r2-client';
import { CDN_ORIGIN, type ReleaseJson } from './types';

export type VerifyLiveOptions = {
  cdnOrigin?: string;
  fetchImpl?: typeof fetch;
  /** CDN キャッシュ反映待ちのリトライ回数（既定: 3） */
  maxAttempts?: number;
  /** リトライ間隔ミリ秒（既定: 3000） */
  retryDelayMs?: number;
  /** バージョン固定版 URL（/<key>/<version>/*）の 200 と ZIP/JSON の 404 も検証するか（既定: true） */
  verifyPinned?: boolean;
  cliPath?: string;
};

async function fetchBuffer(
  url: string,
  fetchImpl: typeof fetch
): Promise<{ status: number; body: Buffer }> {
  const res = await fetchImpl(url, {
    headers: { 'cache-control': 'no-cache' },
  });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}

/**
 * 公開 URL（https://kintone-plugin.konomi.app/<key>/...）から実際の配信ファイルを取得し、
 * version・JS/CSS の SHA-256・公開 ZIP のプラグイン ID / 版 / SHA-256 を照合する。
 */
export async function verifyLiveRelease(
  release: ReleaseJson,
  options?: VerifyLiveOptions
): Promise<{ checkedUrls: string[] }> {
  const origin = options?.cdnOrigin ?? CDN_ORIGIN;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const maxAttempts = options?.maxAttempts ?? 3;
  const retryDelayMs = options?.retryDelayMs ?? 3000;

  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const checkedUrls: string[] = [];

      // 1. version ファイル照合
      const versionUrl = `${origin}/${release.key}/version`;
      const versionRes = await fetchBuffer(versionUrl, fetchImpl);
      if (versionRes.status !== 200) {
        throw new Error(`version の取得に失敗しました (${versionRes.status}): ${versionUrl}`);
      }
      const liveVersion = versionRes.body.toString('utf8').trim();
      if (liveVersion !== release.version) {
        throw new Error(
          `公開 version が一致しません（期待: ${release.version}, 実際: ${liveVersion}）`
        );
      }
      checkedUrls.push(versionUrl);

      // 2. 公開 JS/CSS の SHA-256 照合
      for (const fileName of ['desktop.js', 'desktop.css', 'config.js', 'config.css']) {
        const expected = release.files[fileName];
        if (!expected) continue;
        const url = `${origin}/${release.key}/${fileName}`;
        const res = await fetchBuffer(url, fetchImpl);
        if (res.status !== 200) {
          throw new Error(`配信ファイルの取得に失敗しました (${res.status}): ${url}`);
        }
        const actualSha = sha256Hex(res.body);
        if (actualSha !== expected.sha256) {
          throw new Error(
            `SHA-256 が一致しません (${url}): 期待 ${expected.sha256}, 実際 ${actualSha}`
          );
        }
        checkedUrls.push(url);
      }

      // 3. 通常版 ZIP の照合（公開対象の場合）
      const standardZipMeta = release.files['plugin.zip'];
      if (release.publishStandardZip && standardZipMeta) {
        const zipUrl = `${origin}/${release.key}/kintone-plugin-${release.key}.zip`;
        const res = await fetchBuffer(zipUrl, fetchImpl);
        if (res.status !== 200) {
          throw new Error(`公開 ZIP の取得に失敗しました (${res.status}): ${zipUrl}`);
        }
        const actualSha = sha256Hex(res.body);
        if (actualSha !== standardZipMeta.sha256) {
          throw new Error(
            `公開 ZIP の SHA-256 が一致しません (${zipUrl}): 期待 ${standardZipMeta.sha256}, 実際 ${actualSha}`
          );
        }
        const tmpDir = await mkdtemp(join(tmpdir(), 'kintone-verify-live-'));
        try {
          const zipPath = join(tmpDir, 'downloaded.zip');
          await writeFile(zipPath, res.body);
          const info = await inspectPluginZip(zipPath, options?.cliPath);
          if (info.id !== release.pluginId || info.version !== release.version) {
            throw new Error(
              `公開 ZIP のメタデータが一致しません（期待: ${release.pluginId}@${release.version}, 実際: ${info.id}@${info.version}）`
            );
          }
        } finally {
          await rm(tmpDir, { recursive: true, force: true });
        }
        checkedUrls.push(zipUrl);
      }

      // 4. バージョン固定版 Worker ルートの検証（JS/CSS は 200 + SHA-256 一致、ZIP/JSON は 404）
      if (options?.verifyPinned !== false) {
        for (const fileName of ['desktop.js', 'desktop.css', 'config.js', 'config.css']) {
          const expected = release.files[fileName];
          if (!expected) continue;
          const pinnedUrl = `${origin}/${release.key}/${release.version}/${fileName}`;
          const res = await fetchBuffer(pinnedUrl, fetchImpl);
          if (res.status !== 200) {
            throw new Error(`固定版ファイルの取得に失敗しました (${res.status}): ${pinnedUrl}`);
          }
          const actualSha = sha256Hex(res.body);
          if (actualSha !== expected.sha256) {
            throw new Error(
              `固定版 SHA-256 が一致しません (${pinnedUrl}): 期待 ${expected.sha256}, 実際 ${actualSha}`
            );
          }
          checkedUrls.push(pinnedUrl);
        }

        for (const blockedFile of ['plugin.zip', 'release.json']) {
          const blockedUrl = `${origin}/${release.key}/${release.version}/${blockedFile}`;
          const res = await fetchBuffer(blockedUrl, fetchImpl);
          if (res.status !== 404) {
            throw new Error(
              `非公開であるべきパスが 404 を返しませんでした (${res.status}): ${blockedUrl}`
            );
          }
        }
      }

      return { checkedUrls };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < maxAttempts && retryDelayMs > 0) {
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }
  }

  throw lastError ?? new Error('公開 URL の照合に失敗しました');
}
