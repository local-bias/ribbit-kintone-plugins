// @vitest-environment happy-dom
import { clearPluginUpdateCheckCache } from '@repo/utils';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginConfigProvider, type PluginConfigWithMeta } from '../../context';
import { Notification } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const RELEASE_PAGE_URL = 'https://ribbit.konomi.app/kintone-plugin/';

const sampleConfig: PluginConfigWithMeta = {
  id: 'ribbit-kintone-plugin-tab',
  key: 'tab',
  pluginReleasePageUrl: RELEASE_PAGE_URL,
  manifest: {
    base: {
      version: '3.0.0',
    },
  },
};

describe('Notification', () => {
  const originalFetch = globalThis.fetch;
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
    globalThis.fetch = originalFetch;
    clearPluginUpdateCheckCache();
    vi.restoreAllMocks();
  });

  function renderNotification(enabled?: boolean) {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => {
      root?.render(
        <PluginConfigProvider config={sampleConfig}>
          <Notification enabled={enabled} />
        </PluginConfigProvider>
      );
    });
    return container;
  }

  it('CDN に新しいバージョンがある場合は案内メッセージとリリースページへのリンクを表示する', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('3.2.0\n', { status: 200 })) as unknown as typeof fetch;

    const host = renderNotification();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain('新しいバージョンのプラグインが利用可能です');
    expect(host.textContent).toContain('v3.2.0');
    expect(host.textContent).toContain('v3.0.0');

    const link = host.querySelector('a');
    expect(link?.getAttribute('href')).toBe(RELEASE_PAGE_URL);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('最新バージョンと同一または古い場合は表示しない', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('3.0.0\n', { status: 200 })) as unknown as typeof fetch;

    const host = renderNotification();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toBe('');
  });

  it('enabled={false} の場合はバージョン確認を行わず表示しない', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('4.0.0\n', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const host = renderNotification(false);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(host.textContent).toBe('');
  });
});
