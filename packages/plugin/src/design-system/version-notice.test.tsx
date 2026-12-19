// @vitest-environment happy-dom
import { URL_RELEASE_PAGE } from '@repo/constants';
import { renderInShadow } from '@repo/shadow-dom/testing';
import { clearPluginUpdateCheckCache } from '@repo/utils';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { definePluginConfig } from '../config.mjs';
import { DesignSystemConfigApp } from './config-app';

const sampleConfig = definePluginConfig({
  key: 'date',
  port: 12345,
  version: '1.0.0',
  name: { ja: '日付計算プラグイン', en: 'Date Plugin' },
  description: { ja: '説明', en: 'Description' },
});

const globalWithKintone = globalThis as typeof globalThis & {
  kintone?: Record<string, unknown>;
};

describe('DesignSystemConfigApp version update notice', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    delete globalWithKintone.kintone;
    globalThis.fetch = originalFetch;
    clearPluginUpdateCheckCache();
    vi.restoreAllMocks();
  });

  it('CDN に新しいバージョンがある場合は更新案内とリリースページリンクを表示する', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('1.2.0\n', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const view = renderInShadow(
      <DesignSystemConfigApp
        config={sampleConfig}
        footer={<div>footer</div>}
        bannerUrl={null}
        promotionUrl={null}
      >
        <div>form</div>
      </DesignSystemConfigApp>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(view.shadowRoot.textContent).toContain('新しいバージョンのプラグインが利用可能です');
    expect(view.shadowRoot.textContent).toContain('v1.2.0');
    expect(view.shadowRoot.textContent).toContain('v1.0.0');

    const link = view.shadowRoot.querySelector('a');
    expect(link?.getAttribute('href')).toBe(URL_RELEASE_PAGE);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    view.unmount();
  });

  it('最新バージョンと同一または古い場合は更新案内を表示しない', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('1.0.0\n', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const view = renderInShadow(
      <DesignSystemConfigApp
        config={sampleConfig}
        footer={<div>footer</div>}
        bannerUrl={null}
        promotionUrl={null}
      >
        <div>form</div>
      </DesignSystemConfigApp>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(view.shadowRoot.textContent).not.toContain('新しいバージョンのプラグインが利用可能です');
    const noticeWrapper = view.shadowRoot.querySelector('main > div');
    expect(noticeWrapper?.className).toContain('empty:hidden');
    expect(noticeWrapper?.childNodes.length).toBe(0);
    view.unmount();
  });

  it('checkForUpdates={false} の場合はバージョン確認を行わず案内を表示しない', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('2.0.0\n', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const view = renderInShadow(
      <DesignSystemConfigApp
        config={sampleConfig}
        footer={<div>footer</div>}
        bannerUrl={null}
        promotionUrl={null}
        checkForUpdates={false}
      >
        <div>form</div>
      </DesignSystemConfigApp>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(view.shadowRoot.textContent).not.toContain('新しいバージョンのプラグインが利用可能です');
    view.unmount();
  });
});
