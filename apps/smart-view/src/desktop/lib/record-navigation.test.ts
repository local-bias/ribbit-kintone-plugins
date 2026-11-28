import { describe, expect, test } from 'vitest';
import { buildListUrl, type StoredRecordNavigationContext } from './record-navigation';

const createContext = (
  overrides: Partial<StoredRecordNavigationContext> = {}
): StoredRecordNavigationContext => ({
  appId: '1',
  viewId: '100',
  queryString: '',
  recordIds: ['1', '2', '3'],
  expiresAt: Date.now() + 60_000,
  ...overrides,
});

describe('buildListUrl', () => {
  test('queryString が空文字のとき、生成 URL に q パラメータが含まれない', () => {
    const url = buildListUrl(createContext({ queryString: '' }));

    expect(url).not.toContain('q=');
    expect(new URL(url, 'https://example.cybozu.com').searchParams.has('q')).toBe(false);
  });

  test('queryString が非空でも一覧のフィルタを固定しないよう q パラメータを含めない', () => {
    const url = buildListUrl(createContext({ queryString: 'status = "対応中"' }));

    expect(new URL(url, 'https://example.cybozu.com').searchParams.has('q')).toBe(false);
  });

  test('view パラメータと listSearchParams(sv_*)が URL に含まれる', () => {
    const url = buildListUrl(
      createContext({
        viewId: '100',
        listSearchParams: { sv_search: 'foo', sv_sort: 'bar' },
      })
    );

    const searchParams = new URL(url, 'https://example.cybozu.com').searchParams;
    expect(searchParams.get('view')).toBe('100');
    expect(searchParams.get('sv_search')).toBe('foo');
    expect(searchParams.get('sv_sort')).toBe('bar');
  });

  test('listSearchParams が未定義でも正常な URL を返す', () => {
    const url = buildListUrl(createContext({ listSearchParams: undefined }));

    const searchParams = new URL(url, 'https://example.cybozu.com').searchParams;
    expect(searchParams.get('view')).toBe('100');
    expect(searchParams.has('q')).toBe(false);
  });
});
