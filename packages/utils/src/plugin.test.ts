import { createKetch } from '@konomi-app/ketch';
import { URL_PLUGIN_CDN, URL_RELEASE_PAGE } from '@repo/constants';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkPluginUpdate,
  checkPluginUpdateCached,
  clearPluginUpdateCheckCache,
  comparePluginVersions,
  fetchLatestPluginVersion,
  getInstalledPluginVersion,
  getPluginUpdateNoticeLabels,
  getPluginUpdateSnapshot,
  hasNewVersion,
  isNewerPluginVersion,
  resolvePluginKey,
  resolvePluginReleasePageUrl,
  subscribePluginUpdate,
} from './plugin';

vi.mock('@konomi-app/ketch', () => ({
  createKetch: vi.fn(),
}));

const globalWithKintone = globalThis as typeof globalThis & {
  kintone?: Record<string, unknown>;
};

describe('comparePluginVersions / isNewerPluginVersion', () => {
  it('ドット区切り数値バージョンを大小比較する', () => {
    expect(comparePluginVersions('2.0.0', '1.9.9')).toBe(1);
    expect(comparePluginVersions('1.10.0', '1.2.0')).toBe(1);
    expect(comparePluginVersions('1.2.1', '1.2')).toBe(1);
    expect(comparePluginVersions('1.2.0', '1.2')).toBe(0);
    expect(comparePluginVersions('1.5.0', '1.5.0')).toBe(0);
    expect(comparePluginVersions('1.4.9', '1.5.0')).toBe(-1);
    expect(comparePluginVersions(' 2.0.0\n', '1.0.0')).toBe(1);
  });

  it('不正なバージョン文字列は null / false を返す', () => {
    expect(comparePluginVersions('<html>404</html>', '1.0.0')).toBeNull();
    expect(comparePluginVersions('', '1.0.0')).toBeNull();
    expect(comparePluginVersions('1.0.0', 'invalid')).toBeNull();
    expect(isNewerPluginVersion('<html>404</html>', '1.0.0')).toBe(false);
    expect(isNewerPluginVersion('1.4.0', '1.5.0')).toBe(false);
    expect(isNewerPluginVersion('1.5.0', '1.5.0')).toBe(false);
    expect(isNewerPluginVersion('1.5.1', '1.5.0')).toBe(true);
  });
});

describe('resolvePluginKey / resolvePluginReleasePageUrl', () => {
  it('key → manifest.prod URL → id の優先順位で配布キーを解決する', () => {
    expect(resolvePluginKey({ key: 'chatgpt', id: 'ribbit-kintone-plugin-other' })).toBe('chatgpt');
    expect(
      resolvePluginKey({
        id: 'custom-id',
        manifest: {
          prod: {
            config: {
              js: [
                `${URL_PLUGIN_CDN}/common/config.js`,
                `${URL_PLUGIN_CDN}/update-bridge/config.js`,
              ],
            },
          },
        },
      })
    ).toBe('update-bridge');
    expect(resolvePluginKey({ id: 'ribbit-kintone-plugin-date' })).toBe('date');
    expect(resolvePluginKey({ id: 'invalid key' })).toBeNull();
    expect(resolvePluginKey(null)).toBeNull();
  });

  it('リリースページ URL の既定値に URL_RELEASE_PAGE を返し、不正スキームや不正 URL を拒否する', () => {
    expect(resolvePluginReleasePageUrl()).toBe(URL_RELEASE_PAGE);
    expect(resolvePluginReleasePageUrl({})).toBe(URL_RELEASE_PAGE);
    expect(resolvePluginReleasePageUrl({ pluginReleasePageUrl: 'https://example.com/' })).toBe(
      'https://example.com/'
    );
    expect(resolvePluginReleasePageUrl({ pluginReleasePageUrl: 'javascript:alert(1)' })).toBe(
      URL_RELEASE_PAGE
    );
    expect(resolvePluginReleasePageUrl({ pluginReleasePageUrl: 'data:text/html,<h1>x</h1>' })).toBe(
      URL_RELEASE_PAGE
    );
    expect(resolvePluginReleasePageUrl({ pluginReleasePageUrl: 'not a url' })).toBe(
      URL_RELEASE_PAGE
    );
  });
});

describe('getInstalledPluginVersion', () => {
  afterEach(() => {
    delete globalWithKintone.kintone;
    vi.clearAllMocks();
  });

  it('kintone REST API (/k/v1/plugins.json) が取得できる場合は実インストール版を優先する', async () => {
    const apiMock = vi.fn().mockResolvedValue({
      plugins: [{ id: 'abcdefghijklmnopabcdefghijklmnop', version: '1.2.0' }],
    });
    const urlMock = vi.fn((path: string) => path);
    globalWithKintone.kintone = {
      $PLUGIN_ID: 'abcdefghijklmnopabcdefghijklmnop',
      api: Object.assign(apiMock, { url: urlMock }),
    };

    expect(await getInstalledPluginVersion('2.0.0')).toBe('1.2.0');
    expect(urlMock).toHaveBeenCalledWith('/k/v1/plugins.json', false);
    expect(apiMock).toHaveBeenCalledWith('/k/v1/plugins.json', 'GET', {
      ids: ['abcdefghijklmnopabcdefghijklmnop'],
    });
  });

  it('kintone.$PLUGIN_ID が未設定でも設定画面 URL の pluginId クエリから実インストール版を取得する', async () => {
    const pluginId = 'bcdefghijklmnopabcdefghijklmnopa';
    const apiMock = vi.fn().mockResolvedValue({
      plugins: [{ id: pluginId, version: '1.1.0' }],
    });
    const originalLocation = globalThis.location;
    Object.defineProperty(globalThis, 'location', {
      value: { search: `?pluginId=${pluginId}` },
      configurable: true,
    });
    globalWithKintone.kintone = { api: apiMock };

    try {
      expect(await getInstalledPluginVersion('2.0.0')).toBe('1.1.0');
      expect(apiMock).toHaveBeenCalledWith('/k/v1/plugins.json', 'GET', { ids: [pluginId] });
    } finally {
      Object.defineProperty(globalThis, 'location', {
        value: originalLocation,
        configurable: true,
      });
    }
  });

  it('権限エラー等で REST API が失敗した場合はフォールバック版を返す', async () => {
    const apiMock = vi.fn().mockRejectedValue(new Error('403 Forbidden'));
    globalWithKintone.kintone = {
      $PLUGIN_ID: 'abcdefghijklmnopabcdefghijklmnop',
      api: apiMock,
    };

    expect(await getInstalledPluginVersion('1.5.0')).toBe('1.5.0');
  });
});

describe('fetchLatestPluginVersion / hasNewVersion / checkPluginUpdate', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    delete globalWithKintone.kintone;
    globalThis.fetch = originalFetch;
    clearPluginUpdateCheckCache();
    vi.clearAllMocks();
  });

  it('kintone.proxy 環境では引数なしの createKetch() で最新バージョンを取得し大小比較する', async () => {
    globalWithKintone.kintone = { proxy: vi.fn() };
    const ketchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('2.0.0\n', { status: 200 }))
      .mockResolvedValueOnce(new Response('1.5.0\n', { status: 200 }))
      .mockResolvedValueOnce(new Response('1.4.0\n', { status: 200 }));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);

    expect(await hasNewVersion('sample-plugin', '1.5.0')).toBe(true);
    expect(await hasNewVersion('sample-plugin', '1.5.0')).toBe(false);
    expect(await hasNewVersion('sample-plugin', '1.5.0')).toBe(false);
    expect(createKetch).toHaveBeenCalledWith();
    expect(ketchMock).toHaveBeenCalledWith(`${URL_PLUGIN_CDN}/sample-plugin/version`);
  });

  it('HTTP エラー (404/500)・空レスポンス・不正形式・ネットワーク例外では false / null を返す', async () => {
    globalWithKintone.kintone = { proxy: vi.fn() };
    const ketchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>404</html>', { status: 404 }))
      .mockResolvedValueOnce(new Response('   \n', { status: 200 }))
      .mockResolvedValueOnce(new Response('not-a-version', { status: 200 }))
      .mockRejectedValueOnce(new Error('network error'));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);

    expect(await fetchLatestPluginVersion('sample-plugin')).toBeNull();
    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
  });

  it('通常版 ZIP で CDN の config.js が最新でも、インストール済み ZIP が古ければ hasUpdate: true を返す', async () => {
    const apiMock = vi.fn().mockResolvedValue({
      plugins: [{ id: 'abcdefghijklmnopabcdefghijklmnop', version: '1.0.0' }],
    });
    const ketchMock = vi.fn().mockResolvedValue(new Response('2.0.0\n', { status: 200 }));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);
    globalWithKintone.kintone = {
      $PLUGIN_ID: 'abcdefghijklmnopabcdefghijklmnop',
      api: apiMock,
      proxy: vi.fn(),
    };

    const result = await checkPluginUpdate({
      pluginKey: 'date',
      currentVersion: '2.0.0',
    });

    expect(result).toEqual({
      hasUpdate: true,
      currentVersion: '1.0.0',
      latestVersion: '2.0.0',
    });
  });

  it('subscribePluginUpdate / checkPluginUpdateCached は重複リクエストを防ぎスナップショットを更新する', async () => {
    globalWithKintone.kintone = { proxy: vi.fn() };
    const ketchMock = vi.fn().mockResolvedValue(new Response('2.1.0\n', { status: 200 }));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);

    const params = { pluginKey: 'tooltip', currentVersion: '2.0.0' };
    expect(getPluginUpdateSnapshot(params).hasUpdate).toBe(false);

    const listener = vi.fn();
    const unsubscribe = subscribePluginUpdate(params, listener);
    const secondPromise = checkPluginUpdateCached(params);

    const result = await secondPromise;
    expect(result).toEqual({
      hasUpdate: true,
      currentVersion: '2.0.0',
      latestVersion: '2.1.0',
    });
    expect(getPluginUpdateSnapshot(params)).toEqual(result);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(ketchMock).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('多言語の更新通知ラベルを生成する', () => {
    const ja = getPluginUpdateNoticeLabels({
      currentVersion: '1.0.0',
      latestVersion: '1.2.0',
      lang: 'ja',
    });
    expect(ja.title).toContain('新しいバージョン');
    expect(ja.description).toContain('v1.2.0');
    expect(ja.description).toContain('v1.0.0');
    expect(ja.actionLabel).toBe('リリースページを開く');

    const en = getPluginUpdateNoticeLabels({
      currentVersion: '1.0.0',
      latestVersion: '1.2.0',
      lang: 'en',
    });
    expect(en.title).toContain('new version');
    expect(en.description).toContain('v1.2.0');
    expect(en.description).toContain('v1.0.0');

    globalWithKintone.kintone = {
      getLoginUser: () => {
        throw new Error('unavailable');
      },
    };
    const fallback = getPluginUpdateNoticeLabels({
      currentVersion: '1.0.0',
      latestVersion: '1.2.0',
    });
    expect(fallback.title).toContain('新しいバージョン');
  });
});
