import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginErrorBoundary } from './error-boundary';

const pluginMeta = {
  id: 'plugin-abc',
  pluginReleasePageUrl: 'https://example.com/release',
  manifest: {
    base: {
      name: { ja: 'テストプラグイン', en: 'Test Plugin' },
      version: '2.0.0',
    },
  },
};

function Boom({ shouldThrow, value }: { shouldThrow: boolean; value?: unknown }) {
  if (shouldThrow) {
    throw value ?? new Error('boom error');
  }
  return <div>正常表示</div>;
}

describe('PluginErrorBoundary', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('正常描画・Error/文字列/不明例外・再試行 300ms 復帰・release URL 遷移を検証する', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    let shouldThrow = false;

    const view = renderInShadow(
      <PluginErrorBoundary config={pluginMeta}>
        <Boom shouldThrow={false} />
      </PluginErrorBoundary>
    );
    expect(view.shadowRoot.textContent).toContain('正常表示');

    shouldThrow = true;
    function ToggleBoom() {
      if (shouldThrow) throw new Error('boom error');
      return <div>復帰済み</div>;
    }

    view.rerender(
      <PluginErrorBoundary config={pluginMeta}>
        <ToggleBoom />
      </PluginErrorBoundary>
    );
    expect(view.shadowRoot.querySelector('[role="alert"]')?.textContent).toContain('boom error');
    expect(view.shadowRoot.textContent).toContain('テストプラグイン');
    expect(view.shadowRoot.textContent).toContain('2.0.0');
    expect(view.shadowRoot.textContent).toContain('plugin-abc');

    const latestBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('最新版を確認')
    );
    act(() => {
      latestBtn?.click();
    });
    expect(openSpy).toHaveBeenCalledWith(
      'https://example.com/release',
      '_blank',
      'noopener,noreferrer'
    );

    vi.useFakeTimers();
    shouldThrow = false;
    const retryBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('再試行する')
    );
    act(() => {
      retryBtn?.click();
    });
    expect(view.shadowRoot.textContent).toContain('再試行しています...');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(view.shadowRoot.textContent).toContain('復帰済み');
    view.unmount();
  });

  it('文字列例外・非文字列例外・pluginReleasePageUrl 未指定時を安全に扱う', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const noUrlMeta = {
      ...pluginMeta,
      pluginReleasePageUrl: undefined,
      manifest: { base: { name: { en: 'Only EN' }, version: '1.0.0' } },
    };
    const view = renderInShadow(
      <PluginErrorBoundary config={noUrlMeta} labels={{ unknownError: '不明です' }}>
        <Boom shouldThrow value='文字列の例外' />
      </PluginErrorBoundary>
    );
    expect(view.shadowRoot.textContent).toContain('文字列の例外');
    expect(view.shadowRoot.textContent).toContain('Only EN');
    expect(view.shadowRoot.textContent).not.toContain('最新版を確認');

    const view2 = renderInShadow(
      <PluginErrorBoundary config={noUrlMeta} labels={{ unknownError: '不明です' }}>
        <Boom shouldThrow value={42} />
      </PluginErrorBoundary>
    );
    expect(view2.shadowRoot.textContent).toContain('不明です');
    view.unmount();
    view2.unmount();
  });
});
