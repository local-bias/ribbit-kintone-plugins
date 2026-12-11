import { getRecords, type kintoneAPI } from '@konomi-app/kintone-utilities';

const KINTONE_RECORDS_PAGE_SIZE = 500;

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
}): Promise<{ records: kintoneAPI.RecordData[]; truncated: boolean }> => {
  const { appId, rawQuery, maxRecords, guestSpaceId, signal, fetchPage = getRecords } = params;

  const limitCap = Math.max(1, maxRecords);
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
      break;
    }

    collected.push(...records);
    offset += records.length;

    if (records.length < pageLimit) {
      break;
    }
  }

  // maxRecords が 500 の倍数（500 / 1000）でちょうど満杯取得された場合は次レコードの存在を1件だけ確認する
  if (
    !truncated &&
    collected.length === limitCap &&
    lastFetchedCount === KINTONE_RECORDS_PAGE_SIZE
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
