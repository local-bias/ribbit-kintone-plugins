import { createKetch } from '@konomi-app/ketch';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasNewVersion } from './plugin';

vi.mock('@konomi-app/ketch', () => ({
  createKetch: vi.fn(),
}));

describe('hasNewVersion', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('CDN の最新バージョンが現在と異なる場合のみ true を返す（前後空白・改行を正規化）', async () => {
    const ketchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('2.0.0\n', { status: 200 }))
      .mockResolvedValueOnce(new Response('1.5.0\n', { status: 200 }));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);

    expect(await hasNewVersion('sample-plugin', '1.5.0')).toBe(true);
    expect(await hasNewVersion('sample-plugin', '1.5.0')).toBe(false);
    expect(createKetch).toHaveBeenCalledWith({ pluginId: 'sample-plugin' });
  });

  it('HTTP エラー (404/500)・空レスポンス・ネットワーク例外では false を返す', async () => {
    const ketchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>404</html>', { status: 404 }))
      .mockResolvedValueOnce(new Response('   \n', { status: 200 }))
      .mockRejectedValueOnce(new Error('network error'));
    vi.mocked(createKetch).mockReturnValue(ketchMock as unknown as ReturnType<typeof createKetch>);

    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
    expect(await hasNewVersion('sample-plugin', '1.0.0')).toBe(false);
  });
});
