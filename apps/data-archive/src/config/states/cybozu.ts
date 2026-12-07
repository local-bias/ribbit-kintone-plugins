import { atom } from 'jotai';

const CYBOZU_API_PAGE_SIZE = 100;
/** 想定外のレスポンスによる無限ループ防止上限 (100 * 100 = 10,000 件) */
const MAX_PAGES = 100;

export type CybozuEntityOption = {
  code: string;
  name: string;
};

export type CybozuEntityLoadResult = {
  items: CybozuEntityOption[];
  failed: boolean;
};

const fetchCybozuCollection = async <K extends 'users' | 'groups' | 'organizations'>(
  endpoint: K
): Promise<CybozuEntityLoadResult> => {
  try {
    const url = kintone.api.url(`/v1/${endpoint}`);
    const items: CybozuEntityOption[] = [];

    for (let page = 0; page < MAX_PAGES; page++) {
      const offset = page * CYBOZU_API_PAGE_SIZE;
      const response = (await kintone.api(url, 'GET', {
        offset,
        size: CYBOZU_API_PAGE_SIZE,
      })) as Record<K, Array<{ code: string; name: string }> | undefined>;

      const chunk = response[endpoint] ?? [];
      for (const entity of chunk) {
        items.push({ code: entity.code, name: entity.name });
      }
      if (chunk.length < CYBOZU_API_PAGE_SIZE) {
        break;
      }
    }

    return { items, failed: false };
  } catch {
    return { items: [], failed: true };
  }
};

export const cybozuUsersAtom = atom<Promise<CybozuEntityLoadResult>>(() =>
  fetchCybozuCollection('users')
);

export const cybozuGroupsAtom = atom<Promise<CybozuEntityLoadResult>>(() =>
  fetchCybozuCollection('groups')
);

export const cybozuOrganizationsAtom = atom<Promise<CybozuEntityLoadResult>>(() =>
  fetchCybozuCollection('organizations')
);
