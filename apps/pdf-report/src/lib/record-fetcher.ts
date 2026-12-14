import { getRecords, type kintoneAPI } from '@konomi-app/kintone-utilities';

const KINTONE_RECORDS_PAGE_SIZE = 500;
/** kintone GET /k/v1/records.json の offset 最大値（offset=9500, limit=500 で 10,000 件まで取得可能） */
export const KINTONE_OFFSET_MAX_RECORDS = 10_000;

/** カーソル上限などによりカーソル作成ができず、通常取得へフォールバックすべきエラーコード */
const CURSOR_FALLBACK_ERROR_CODES = new Set(['GAIA_TM11', 'GAIA_TM12', 'GAIA_TM13']);

export type FetchAllRecordsStrategy = 'cursor' | 'id-seek' | 'offset';

export type FetchAllRecordsProgress = {
  fetched: number;
  total: number | null;
  strategy: FetchAllRecordsStrategy;
};

export type FetchAllRecordsResult = {
  records: kintoneAPI.RecordData[];
  strategy: FetchAllRecordsStrategy;
  /** カーソル上限フォールバック時に offset 10,000 件上限へ到達して打ち切られたか */
  truncatedByOffsetLimit: boolean;
};

export type CursorApiClient = {
  createCursor: (params: {
    app: string;
    query?: string;
    size: number;
    guestSpaceId?: string;
  }) => Promise<{ id: string; totalCount?: string }>;
  getRecordsByCursor: (params: {
    id: string;
    guestSpaceId?: string;
  }) => Promise<{ records: kintoneAPI.RecordData[]; next: boolean }>;
  deleteCursor: (params: { id: string; guestSpaceId?: string }) => Promise<void>;
};

export const buildCursorApiPath = (guestSpaceId?: string): string =>
  guestSpaceId
    ? kintone.api.url(`/k/guest/${guestSpaceId}/v1/records/cursor`, false)
    : kintone.api.url('/k/v1/records/cursor', true);

const defaultCursorApiClient: CursorApiClient = {
  createCursor: async ({ app, query, size, guestSpaceId }) => {
    const body: Record<string, unknown> = { app, size };
    if (query) {
      body.query = query;
    }
    return (await kintone.api(buildCursorApiPath(guestSpaceId), 'POST', body)) as {
      id: string;
      totalCount?: string;
    };
  },
  getRecordsByCursor: async ({ id, guestSpaceId }) =>
    (await kintone.api(buildCursorApiPath(guestSpaceId), 'GET', { id })) as {
      records: kintoneAPI.RecordData[];
      next: boolean;
    },
  deleteCursor: async ({ id, guestSpaceId }) => {
    await kintone.api(buildCursorApiPath(guestSpaceId), 'DELETE', { id });
  },
};

const extractKintoneErrorCode = (error: unknown): string | null => {
  if (!error || typeof error !== 'object') {
    return null;
  }
  if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  return null;
};

/**
 * カーソル作成上限エラー等、フォールバック（IDシーク / offset ページング）で復旧可能なエラーか判定する。
 * クエリ構文エラー・閲覧権限エラー・AbortError 等はフォールバック対象外とする。
 */
export const isCursorFallbackEligibleError = (error: unknown): boolean => {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return false;
  }
  const code = extractKintoneErrorCode(error);
  if (code && CURSOR_FALLBACK_ERROR_CODES.has(code)) {
    return true;
  }
  if (error instanceof Error) {
    for (const fallbackCode of CURSOR_FALLBACK_ERROR_CODES) {
      if (error.message.includes(fallbackCode)) {
        return true;
      }
    }
  }
  return false;
};

/**
 * kintone.app.getQuery() が返すクエリ文字列から末尾の limit / offset 句を安全に取り除く。
 * 検索条件および order by 句はそのまま保持される。
 */
export const stripTrailingLimitAndOffset = (rawQuery: string): string => {
  return rawQuery
    .replace(/(?:^|\s+)limit\s+\d+(?:\s+offset\s+\d+)?\s*$/i, '')
    .replace(/(?:^|\s+)offset\s+\d+\s*$/i, '')
    .trim();
};

/**
 * 文字列リテラル（"..."）の外側にある最後の `order by` 句の位置を特定し、
 * フィルタ条件部と `order by` 部へ安全に分離する。
 */
export const splitFilterAndOrderBy = (baseQuery: string): { filter: string; orderBy: string } => {
  const trimmed = baseQuery.trim();
  if (!trimmed) {
    return { filter: '', orderBy: '' };
  }

  let inQuotes = false;
  let escaped = false;
  let lastOrderByIndex = -1;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (inQuotes) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inQuotes = false;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    const prevCh = i === 0 ? ' ' : (trimmed[i - 1] ?? ' ');
    if (i === 0 || /[\s)"]/.test(prevCh)) {
      const rest = trimmed.slice(i);
      if (/^order\s+by(?:\s|$)/i.test(rest)) {
        lastOrderByIndex = i;
      }
    }
  }

  if (lastOrderByIndex === -1) {
    return { filter: trimmed, orderBy: '' };
  }

  return {
    filter: trimmed.slice(0, lastOrderByIndex).trim(),
    orderBy: trimmed.slice(lastOrderByIndex).trim(),
  };
};

/**
 * `order by` 句が未指定または `$id asc` / `$id desc` 単独の場合に、
 * ID シーク方式（10,000 件超対応）でソート順を維持できる方向を返す。
 */
const resolveIdSeekDirection = (orderBy: string): 'asc' | 'desc' | null => {
  const trimmed = orderBy.trim();
  if (trimmed === '') {
    // kintone の既定ソートは $id desc
    return 'desc';
  }
  const match = /^order\s+by\s+\$id(?:\s+(asc|desc))?$/i.exec(trimmed);
  if (!match) {
    return null;
  }
  // kintone クエリで asc/desc を省略したときの既定は降順（desc）
  return (match[1]?.toLowerCase() as 'asc' | 'desc' | undefined) ?? 'desc';
};

const extractRecordNumericId = (record: kintoneAPI.RecordData): string | null => {
  const idField = record.$id;
  if (!idField) return null;
  if (typeof idField.value === 'string' && /^\d+$/.test(idField.value.trim())) {
    return idField.value.trim();
  }
  if (typeof idField.value === 'number' && Number.isInteger(idField.value)) {
    return String(idField.value);
  }
  return null;
};

/**
 * `$id > lastId` / `$id < lastId` によるシークページングで 10,000 件超も含め全件取得する。
 */
const fetchAllWithIdSeek = async (params: {
  appId: string;
  filter: string;
  direction: 'asc' | 'desc';
  guestSpaceId?: string;
  signal?: AbortSignal;
  onProgress?: (progress: FetchAllRecordsProgress) => void;
  fetchPage: typeof getRecords;
}): Promise<FetchAllRecordsResult> => {
  const { appId, filter, direction, guestSpaceId, signal, onProgress, fetchPage } = params;
  const collected: kintoneAPI.RecordData[] = [];
  const comparator = direction === 'asc' ? '>' : '<';
  let lastId: string | null = null;

  while (true) {
    signal?.throwIfAborted();
    const conditions: string[] = [];
    if (filter) {
      conditions.push(`(${filter})`);
    }
    if (lastId !== null) {
      conditions.push(`$id ${comparator} ${lastId}`);
    }
    const whereClause = conditions.join(' and ');
    const query = `${whereClause ? `${whereClause} ` : ''}order by $id ${direction} limit ${KINTONE_RECORDS_PAGE_SIZE}`;

    const { records } = await fetchPage({
      app: appId,
      query,
      guestSpaceId,
    });

    signal?.throwIfAborted();
    if (records.length === 0) {
      break;
    }

    collected.push(...records);
    onProgress?.({ fetched: collected.length, total: null, strategy: 'id-seek' });

    if (records.length < KINTONE_RECORDS_PAGE_SIZE) {
      break;
    }

    const tail = records[records.length - 1];
    const nextLastId = tail ? extractRecordNumericId(tail) : null;
    if (!nextLastId || nextLastId === lastId) {
      break;
    }
    lastId = nextLastId;
  }

  return {
    records: collected,
    strategy: 'id-seek',
    truncatedByOffsetLimit: false,
  };
};

/**
 * ソート順を維持したまま、指定された最大件数（maxRecords）までページング取得する。
 * 各ページの前後で AbortSignal を検査し、取得中のキャンセルに即応する。
 */
export const fetchRecordsUpToLimit = async (params: {
  appId: string;
  rawQuery: string;
  maxRecords: number;
  guestSpaceId?: string;
  signal?: AbortSignal;
  fetchPage?: typeof getRecords;
  onProgress?: (fetched: number) => void;
}): Promise<{ records: kintoneAPI.RecordData[]; truncated: boolean }> => {
  const {
    appId,
    rawQuery,
    maxRecords,
    guestSpaceId,
    signal,
    fetchPage = getRecords,
    onProgress,
  } = params;

  const limitCap = Math.max(1, Math.min(maxRecords, KINTONE_OFFSET_MAX_RECORDS));
  const baseQuery = stripTrailingLimitAndOffset(rawQuery);
  const collected: kintoneAPI.RecordData[] = [];
  let offset = 0;
  let truncated = false;
  let lastFetchedCount = 0;

  while (collected.length < limitCap) {
    signal?.throwIfAborted();
    const remaining = limitCap - collected.length;
    // 上限超過の有無を正確に判定するため、最終チャンクでは最大 +1 件まで要求する（最大500）
    const pageLimit = Math.min(KINTONE_RECORDS_PAGE_SIZE, remaining + 1);
    const pagedQuery = `${baseQuery ? `${baseQuery} ` : ''}limit ${pageLimit} offset ${offset}`;

    const { records } = await fetchPage({
      app: appId,
      query: pagedQuery,
      guestSpaceId,
    });

    signal?.throwIfAborted();
    lastFetchedCount = records.length;

    if (records.length === 0) {
      break;
    }

    if (collected.length + records.length > limitCap) {
      collected.push(...records.slice(0, limitCap - collected.length));
      truncated = true;
      onProgress?.(collected.length);
      break;
    }

    collected.push(...records);
    offset += records.length;
    onProgress?.(collected.length);

    if (records.length < pageLimit) {
      break;
    }
  }

  // maxRecords が 500 の倍数でちょうど満杯取得された場合は次レコードの存在を 1 件だけ確認する
  // （kintone の offset 最大値は 10,000 のため、offset === 10,000 でも limit 1 offset 10000 が有効）
  if (
    !truncated &&
    collected.length === limitCap &&
    lastFetchedCount === KINTONE_RECORDS_PAGE_SIZE &&
    offset <= KINTONE_OFFSET_MAX_RECORDS
  ) {
    signal?.throwIfAborted();
    const probeQuery = `${baseQuery ? `${baseQuery} ` : ''}limit 1 offset ${offset}`;
    const probe = await fetchPage({
      app: appId,
      query: probeQuery,
      guestSpaceId,
    });
    signal?.throwIfAborted();
    if (probe.records.length > 0) {
      truncated = true;
    }
  }

  return { records: collected, truncated };
};

/**
 * 絞り込み条件・ソート順を維持して対象レコードを全件取得する。
 *
 * 1. まず kintone カーソル API を使用して 10,000 件超にも対応した全件取得を試みる（途中中断時は必ず DELETE）。
 * 2. カーソル作成上限エラー（GAIA_TM12 等）が発生した場合は自動フォールバックする:
 *    - `order by` なし、または `$id asc/desc` のみ: ID シーク方式で 10,000 件超も全件取得
 *    - カスタム `order by` あり: `offset` ページングでソート順を維持しつつ最大 10,000 件まで取得
 */
export const fetchAllMatchingRecords = async (params: {
  appId: string;
  rawQuery: string;
  guestSpaceId?: string;
  signal?: AbortSignal;
  onProgress?: (progress: FetchAllRecordsProgress) => void;
  cursorClient?: CursorApiClient;
  fetchPage?: typeof getRecords;
  offsetLimitCap?: number;
}): Promise<FetchAllRecordsResult> => {
  const {
    appId,
    rawQuery,
    guestSpaceId,
    signal,
    onProgress,
    cursorClient = defaultCursorApiClient,
    fetchPage = getRecords,
    offsetLimitCap = KINTONE_OFFSET_MAX_RECORDS,
  } = params;

  signal?.throwIfAborted();
  const baseQuery = stripTrailingLimitAndOffset(rawQuery);

  let cursor: { id: string; totalCount?: string } | null = null;
  try {
    cursor = await cursorClient.createCursor({
      app: appId,
      query: baseQuery || undefined,
      size: KINTONE_RECORDS_PAGE_SIZE,
      guestSpaceId,
    });
  } catch (error) {
    if (!isCursorFallbackEligibleError(error)) {
      throw error;
    }
  }

  if (cursor) {
    const cursorId = cursor.id;
    const parsedTotal =
      cursor.totalCount !== undefined && Number.isFinite(Number(cursor.totalCount))
        ? Number(cursor.totalCount)
        : null;
    const collected: kintoneAPI.RecordData[] = [];
    let cursorStillOpen = true;

    try {
      while (true) {
        signal?.throwIfAborted();
        const page = await cursorClient.getRecordsByCursor({
          id: cursorId,
          guestSpaceId,
        });
        if (!page.next) {
          cursorStillOpen = false;
        }
        signal?.throwIfAborted();

        collected.push(...page.records);
        onProgress?.({
          fetched: collected.length,
          total: parsedTotal,
          strategy: 'cursor',
        });

        if (!page.next) {
          break;
        }
      }
      return {
        records: collected,
        strategy: 'cursor',
        truncatedByOffsetLimit: false,
      };
    } finally {
      if (cursorStillOpen) {
        await cursorClient.deleteCursor({ id: cursorId, guestSpaceId }).catch(() => undefined);
      }
    }
  }

  // カーソル作成上限フォールバック
  const { filter, orderBy } = splitFilterAndOrderBy(baseQuery);
  const seekDirection = resolveIdSeekDirection(orderBy);
  if (seekDirection !== null) {
    return fetchAllWithIdSeek({
      appId,
      filter,
      direction: seekDirection,
      guestSpaceId,
      signal,
      onProgress,
      fetchPage,
    });
  }

  const { records, truncated } = await fetchRecordsUpToLimit({
    appId,
    rawQuery: baseQuery,
    maxRecords: offsetLimitCap,
    guestSpaceId,
    signal,
    fetchPage,
    onProgress: (fetched) => onProgress?.({ fetched, total: null, strategy: 'offset' }),
  });

  return {
    records,
    strategy: 'offset',
    truncatedByOffsetLimit: truncated,
  };
};
