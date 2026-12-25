import { getAppId, getViews, updateViews } from '@konomi-app/kintone-utilities';
import { createStore } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCustomViewSyncHook } from './custom-view';

vi.mock('@konomi-app/kintone-utilities', () => ({
  getAppId: vi.fn(),
  getViews: vi.fn(),
  updateViews: vi.fn(),
}));

describe('createCustomViewSyncHook', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const makeCtx = <T>(pluginConfig: T) => {
    const store = createStore();
    return {
      get: store.get.bind(store),
      set: store.set.bind(store),
      pluginConfig,
    };
  };

  it('対象 ID の CUSTOM ビューだけ html と pager を更新する', async () => {
    vi.mocked(getAppId).mockReturnValue(123);
    vi.mocked(getViews).mockResolvedValue({
      views: {
        対象カスタム: { id: '100', type: 'CUSTOM', name: '対象カスタム', html: '', pager: true },
        別カスタム: {
          id: '200',
          type: 'CUSTOM',
          name: '別カスタム',
          html: '<p>keep</p>',
          pager: true,
        },
        通常一覧: { id: '100', type: 'LIST', name: '通常一覧' },
      } as never,
      revision: '1',
    });

    const hook = createCustomViewSyncHook<{ conditions: Array<{ viewId: string }> }>({
      getViewIds: (cfg) => cfg.conditions.map((c) => c.viewId),
      viewRootId: 'my-root-id',
      guestSpaceId: '42',
    });

    await hook(makeCtx({ conditions: [{ viewId: '100' }, { viewId: '' }] }));

    expect(getViews).toHaveBeenCalledWith({
      app: 123,
      preview: true,
      guestSpaceId: '42',
    });
    expect(updateViews).toHaveBeenCalledWith({
      app: 123,
      guestSpaceId: '42',
      views: {
        対象カスタム: {
          id: '100',
          type: 'CUSTOM',
          name: '対象カスタム',
          html: "<div id='my-root-id'></div>",
          pager: false,
        },
        別カスタム: {
          id: '200',
          type: 'CUSTOM',
          name: '別カスタム',
          html: '<p>keep</p>',
          pager: true,
        },
        通常一覧: { id: '100', type: 'LIST', name: '通常一覧' },
      },
    });
  });

  it('アプリ ID が取得できない場合は API を呼ばずに終了する', async () => {
    vi.mocked(getAppId).mockReturnValue(null);
    const hook = createCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (cfg) => [cfg.viewId],
      viewRootId: 'root',
    });

    await hook(makeCtx({ viewId: '100' }));

    expect(getViews).not.toHaveBeenCalled();
    expect(updateViews).not.toHaveBeenCalled();
  });

  it('CB_NO02 エラー時は onPermissionDenied を呼び出しエラーを飲み込む', async () => {
    vi.mocked(getAppId).mockReturnValue(1);
    const permError = { code: 'CB_NO02', message: 'no permission' };
    vi.mocked(getViews).mockRejectedValueOnce(permError);

    const onPermissionDenied = vi.fn();
    const onError = vi.fn();
    const hook = createCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (cfg) => [cfg.viewId],
      viewRootId: 'root',
      onPermissionDenied,
      onError,
    });

    await hook(makeCtx({ viewId: '100' }));

    expect(onPermissionDenied).toHaveBeenCalledWith(permError);
    expect(onError).not.toHaveBeenCalled();
  });

  it('その他のエラー時は onError があれば呼び、無ければ再送出する', async () => {
    vi.mocked(getAppId).mockReturnValue(1);
    const apiError = new Error('network error');

    vi.mocked(getViews).mockRejectedValueOnce(apiError);
    const onError = vi.fn();
    const hookWithHandler = createCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (cfg) => [cfg.viewId],
      viewRootId: 'root',
      onError,
    });
    await hookWithHandler(makeCtx({ viewId: '100' }));
    expect(onError).toHaveBeenCalledWith(apiError);

    vi.mocked(getViews).mockRejectedValueOnce(apiError);
    const hookRethrow = createCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (cfg) => [cfg.viewId],
      viewRootId: 'root',
    });
    await expect(hookRethrow(makeCtx({ viewId: '100' }))).rejects.toThrow('network error');
  });

  it('viewRootClassName 指定時は class 属性付き HTML を設定する', async () => {
    vi.mocked(getAppId).mockReturnValue(7);
    vi.mocked(getViews).mockResolvedValue({
      views: {
        対象: { id: '10', type: 'CUSTOM', name: '対象', html: '', pager: true },
      } as never,
      revision: '1',
    });

    const hook = createCustomViewSyncHook<{ viewId: string }>({
      getViewIds: (cfg) => [cfg.viewId],
      viewRootId: 'scheduler-root',
      viewRootClassName: '🐸',
    });

    await hook(makeCtx({ viewId: '10' }));

    expect(updateViews).toHaveBeenCalledWith({
      app: 7,
      guestSpaceId: undefined,
      views: {
        対象: {
          id: '10',
          type: 'CUSTOM',
          name: '対象',
          html: "<div id='scheduler-root' class='🐸'></div>",
          pager: false,
        },
      },
    });
  });
});
