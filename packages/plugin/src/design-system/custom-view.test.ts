import { describe, expect, it, vi } from 'vitest';
import { createDesignSystemCustomViewSyncHook } from './custom-view';

vi.mock('@repo/design-system', () => ({
  rbToast: {
    warning: vi.fn(),
  },
}));

vi.mock('@konomi-app/kintone-utilities', () => ({
  getAppId: () => '1',
  getViews: vi.fn(),
  updateViews: vi.fn(),
}));

describe('createDesignSystemCustomViewSyncHook', () => {
  it('CB_NO02 エラー時に warning トーストを表示して skipSuccessNotification を返す', async () => {
    const { getViews } = await import('@konomi-app/kintone-utilities');
    const { rbToast } = await import('@repo/design-system');

    vi.mocked(getViews).mockRejectedValueOnce({ code: 'CB_NO02' });
    const onPermissionDenied = vi.fn();

    const hook = createDesignSystemCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (c) => [c.viewId],
      viewRootId: 'root',
      onPermissionDenied,
    });

    const result = await hook({
      get: (() => undefined) as never,
      set: (() => undefined) as never,
      pluginConfig: { viewId: '100' },
    });

    expect(onPermissionDenied).toHaveBeenCalledTimes(1);
    expect(rbToast.warning).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ skipSuccessNotification: true });
  });

  it('CB_NO02 以外のエラーはログ出力して例外を飲み込み、設定保存を継続させる', async () => {
    const { getViews } = await import('@konomi-app/kintone-utilities');
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('network error');
    vi.mocked(getViews).mockRejectedValueOnce(err);

    const hook = createDesignSystemCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (c) => [c.viewId],
      viewRootId: 'root',
      logPrefix: '[test]',
    });

    const result = await hook({
      get: (() => undefined) as never,
      set: (() => undefined) as never,
      pluginConfig: { viewId: '100' },
    });

    expect(consoleSpy).toHaveBeenCalledWith('[test] ビューの更新に失敗しました:', err);
    expect(result).toBeUndefined();
    consoleSpy.mockRestore();
  });
});
