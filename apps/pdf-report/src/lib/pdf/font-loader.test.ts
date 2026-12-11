import 'fake-indexeddb/auto';
import { createIdbStore } from '@repo/idb-cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearMemoryFontCache,
  loadCachedFontFromUrls,
  resolvePdfmeFonts,
  validateCustomFontUrl,
} from './font-loader';

describe('font-loader', () => {
  beforeEach(() => {
    clearMemoryFontCache();
  });

  it('validateCustomFontUrl は https のみ許可する', () => {
    expect(validateCustomFontUrl('https://cdn.example.com/font.ttf')).toBe(
      'https://cdn.example.com/font.ttf'
    );
    expect(validateCustomFontUrl('http://cdn.example.com/font.ttf')).toBeNull();
    expect(validateCustomFontUrl('javascript:alert(1)')).toBeNull();
    expect(validateCustomFontUrl('https://user:pass@example.com/font.ttf')).toBeNull();
  });

  it('CDN取得後にIndexedDBへキャッシュし、2回目はネットワークアクセスしない', async () => {
    const idbStore = createIdbStore({
      dbName: `pdf-report-font-test-${Date.now()}`,
      storeName: 'fonts',
    });
    const fakeFont = new Uint8Array(2048).fill(65);
    const fetchMock = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(fakeFont, { status: 200 }));

    const first = await loadCachedFontFromUrls({
      cacheKey: 'preset:test',
      urls: ['https://cdn.example.com/test.ttf'],
      idbStore,
      fetchImpl: fetchMock,
    });
    expect(first.byteLength).toBe(2048);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // メモリキャッシュをクリアしてIndexedDBからのヒットを検証
    clearMemoryFontCache();
    const second = await loadCachedFontFromUrls({
      cacheKey: 'preset:test',
      urls: ['https://cdn.example.com/test.ttf'],
      idbStore,
      fetchImpl: fetchMock,
    });
    expect(second.byteLength).toBe(2048);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('管理アプリ添付のカスタムフォントがある場合は最優先で使用する', async () => {
    const customBytes = new Uint8Array(2048).fill(70);
    const result = await resolvePdfmeFonts({
      fontConfig: { defaultPreset: 'noto-sans-jp', customFontUrl: '' },
      customFontBytes: customBytes,
      customFontName: 'MyCorpFont.ttf',
    });
    expect(result.primaryFontName).toBe('MyCorpFont');
    expect(result.font.MyCorpFont?.fallback).toBe(true);
  });
});
