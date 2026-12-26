import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCollapsedLanes, saveCollapsedLanes, toggleLaneKey } from './collapsed-lanes';

const view = { appId: 1, viewId: '5' };

describe('collapsed-lanes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('保存した折りたたみ状態を一覧ごとに復元する', () => {
    saveCollapsedLanes(view, ['完了', '']);

    expect(loadCollapsedLanes(view)).toEqual(['完了', '']);
    expect(loadCollapsedLanes({ appId: 1, viewId: '6' })).toEqual([]);
    expect(loadCollapsedLanes({ appId: 2, viewId: '5' })).toEqual([]);
  });

  it.each(['{broken', '{"a":1}', '[1,2]'])('壊れた保存値 %s は無視する', (value) => {
    vi.spyOn(localStorage, 'getItem').mockReturnValue(value);
    expect(loadCollapsedLanes(view)).toEqual([]);
  });

  it('localStorage が使えない環境でも例外を投げない', () => {
    const failure = () => {
      throw new Error('denied');
    };
    vi.spyOn(localStorage, 'getItem').mockImplementation(failure);
    vi.spyOn(localStorage, 'setItem').mockImplementation(failure);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(loadCollapsedLanes(view)).toEqual([]);
    expect(() => saveCollapsedLanes(view, ['完了'])).not.toThrow();
  });

  it('toggleLaneKey は元の配列を変更せずに追加・削除する', () => {
    const keys = ['完了'];
    expect(toggleLaneKey(keys, '進行中')).toEqual(['完了', '進行中']);
    expect(toggleLaneKey(keys, '完了')).toEqual([]);
    expect(keys).toEqual(['完了']);
  });
});
