import { getAllApps, getViews } from '@konomi-app/kintone-utilities';
import { atom, createStore } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAllKintoneAppsAtom, createCurrentAppViewsAtom } from './kintone';

vi.mock('@konomi-app/kintone-utilities', () => ({
  getAllApps: vi.fn(),
  getAppId: vi.fn(() => '42'),
  getFormFields: vi.fn(),
  getFormLayout: vi.fn(),
  getSpace: vi.fn(),
  getViews: vi.fn(),
  withSpaceIdFallback: vi.fn(),
}));

describe('createAllKintoneAppsAtom', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('guestSpaceId と refreshAtom と sortByAppId をサポートする', async () => {
    vi.mocked(getAllApps)
      .mockResolvedValueOnce([
        { appId: '10', name: 'B' },
        { appId: '2', name: 'A' },
      ] as never)
      .mockResolvedValueOnce([{ appId: '3', name: 'C' }] as never);

    const store = createStore();
    const refreshAtom = atom(0);
    const appsAtom = createAllKintoneAppsAtom({
      guestSpaceId: '7',
      refreshAtom,
      sortByAppId: true,
    });

    const first = await store.get(appsAtom);
    expect(getAllApps).toHaveBeenCalledWith({ guestSpaceId: '7' });
    expect(first.map((a) => a.appId)).toEqual(['2', '10']);

    store.set(refreshAtom, 1);
    const second = await store.get(appsAtom);
    expect(second.map((a) => a.appId)).toEqual(['3']);
    expect(getAllApps).toHaveBeenCalledTimes(2);
  });
});

describe('createCurrentAppViewsAtom', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sorted: true で index 昇順ソートされた一覧配列を返す', async () => {
    vi.mocked(getViews).mockResolvedValueOnce({
      views: {
        second: { id: '2', name: 'second', index: '2', type: 'LIST' },
        first: { id: '1', name: 'first', index: '0', type: 'CUSTOM' },
      },
      revision: '1',
    } as never);

    const store = createStore();
    const viewsAtom = createCurrentAppViewsAtom({ guestSpaceId: '7', preview: true, sorted: true });
    const views = await store.get(viewsAtom);

    expect(getViews).toHaveBeenCalledWith({ app: '42', preview: true, guestSpaceId: '7' });
    expect(views.map((v) => v.id)).toEqual(['1', '2']);
  });
});
