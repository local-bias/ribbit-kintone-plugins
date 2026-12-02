/**
 * cybozu.com User API の既定の1ページあたり最大取得件数
 *
 * `@konomi-app/kintone-utilities` の `getCybozuUsers` / `getCybozuGroups` / `getCybozuOrganizations` は
 * ページネーションを行わず100件で打ち切られるため、101件以上の環境でも全件取得できるよう
 * `offset` / `size` で繰り返し取得します。
 */
export const CYBOZU_API_PAGE_SIZE = 100;

/** 想定外のレスポンスによる無限ループを防ぐための上限ページ数 (100 * 100 = 10,000件) */
const DEFAULT_MAX_PAGES = 100;

export type CybozuEntity = { code: string; name: string };

/**
 * `offset` / `size` ベースのページネーションAPIから全件を取得します
 */
export const fetchAllPaginated = async <T>(
  fetchPage: (params: { offset: number; size: number }) => Promise<T[]>,
  options?: { pageSize?: number; maxPages?: number }
): Promise<T[]> => {
  const pageSize = options?.pageSize ?? CYBOZU_API_PAGE_SIZE;
  const maxPages = options?.maxPages ?? DEFAULT_MAX_PAGES;
  const results: T[] = [];

  for (let page = 0; page < maxPages; page++) {
    const offset = page * pageSize;
    const chunk = await fetchPage({ offset, size: pageSize });
    results.push(...chunk);
    if (chunk.length < pageSize) {
      break;
    }
  }

  return results;
};

const fetchCybozuCollection = async <K extends 'users' | 'groups' | 'organizations'>(
  endpoint: K
): Promise<CybozuEntity[]> => {
  const url = kintone.api.url(`/v1/${endpoint}`);
  return fetchAllPaginated(async ({ offset, size }) => {
    const response = (await kintone.api(url, 'GET', { offset, size })) as Record<K, CybozuEntity[]>;
    return (response[endpoint] ?? []).map(({ code, name }) => ({ code, name }));
  });
};

/** kintone環境の全ユーザーをページネーションで取得します */
export const fetchAllCybozuUsers = (): Promise<CybozuEntity[]> => fetchCybozuCollection('users');

/** kintone環境の全グループをページネーションで取得します */
export const fetchAllCybozuGroups = (): Promise<CybozuEntity[]> => fetchCybozuCollection('groups');

/** kintone環境の全組織をページネーションで取得します */
export const fetchAllCybozuOrganizations = (): Promise<CybozuEntity[]> =>
  fetchCybozuCollection('organizations');
