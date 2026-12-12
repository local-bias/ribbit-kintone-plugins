import { getFormFields, getRecords, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { type ReportTemplateDocument, SUBTABLE_ROW_NUMBER_COLUMN } from '@/schema/report-template';
import type { SubtableRow } from './pdf/paginator';

const MAX_RECORDS_PER_QUERY_PAGE = 500;
const KEY_BATCH_SIZE = 40;
/** GET クエリ文字列（URIエンコード後）の安全上限バイト数（HTTP 414 回避） */
const MAX_ENCODED_QUERY_LENGTH = 2500;
/** 1 親レコードあたり／1 バッチあたりの取得安全上限 */
const MAX_RELATED_RECORDS_PER_PARENT = 500;
const MAX_RELATED_RECORDS_PER_BATCH = 5000;

export type ReferenceTableMeta = {
  fieldCode: string;
  label: string;
  relatedAppId: string;
  sourceFieldCode: string;
  relatedFieldCode: string;
  filterCond: string;
  displayFields: string[];
  sort: string;
};

/** 親レコードごと（index 順）に解決済みの関連レコード行マップ: [refFieldCode] => SubtableRow[] */
export type ExternalTableRowsMap = Record<string, SubtableRow[]>;

/**
 * kintone クエリの文字列リテラル用に `\` と `"` をエスケープする。
 */
export const escapeKintoneQueryString = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * 数値・計算フィールドの表記ゆれ（例: "100" vs "100.00", "+0010", "-0"）を
 * 文字列ベースで精度劣化なく正規化する。
 */
export const normalizeNumericKeyString = (raw: string): string => {
  const trimmed = raw.trim();
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) return trimmed;

  const sign = match[1] === '-' ? '-' : '';
  const intPart = (match[2] ?? '0').replace(/^0+(?=\d)/, '') || '0';
  const fracPart = (match[3] ?? '').replace(/0+$/, '');
  if (intPart === '0' && fracPart === '') {
    return '0';
  }
  return fracPart ? `${sign}${intPart}.${fracPart}` : `${sign}${intPart}`;
};

/**
 * アプリコード付き RECORD_NUMBER（例: "ORD-12"）や純粋数値文字列からレコードID数値部分を抽出する。
 */
const extractRecordNumberId = (raw: string): string => {
  const trimmed = raw.trim();
  const dashIdx = trimmed.lastIndexOf('-');
  if (dashIdx >= 0) {
    const tail = trimmed.slice(dashIdx + 1);
    if (/^\d+$/.test(tail)) return normalizeNumericKeyString(tail);
  }
  if (/^\d+$/.test(trimmed)) return normalizeNumericKeyString(trimmed);
  return trimmed;
};

/**
 * フォームフィールド定義から `REFERENCE_TABLE` の設定情報を抽出する。
 */
export const extractReferenceTableMetas = (
  properties: Record<string, kintoneAPI.FieldProperty> | readonly kintoneAPI.FieldProperty[]
): ReferenceTableMeta[] => {
  const items = Array.isArray(properties) ? properties : Object.values(properties);
  const result: ReferenceTableMeta[] = [];

  for (const prop of items) {
    if (prop.type !== 'REFERENCE_TABLE' || !('referenceTable' in prop) || !prop.referenceTable) {
      continue;
    }
    const rt = prop.referenceTable;
    const relatedAppId = String(rt.relatedApp?.app ?? '').trim();
    const sourceFieldCode = String(rt.condition?.field ?? '').trim();
    const relatedFieldCode = String(rt.condition?.relatedField ?? '').trim();
    if (!relatedAppId || !sourceFieldCode || !relatedFieldCode) {
      continue;
    }

    result.push({
      fieldCode: prop.code,
      label: typeof prop.label === 'string' && prop.label ? prop.label : prop.code,
      relatedAppId,
      sourceFieldCode,
      relatedFieldCode,
      filterCond: typeof rt.filterCond === 'string' ? rt.filterCond.trim() : '',
      displayFields: Array.isArray(rt.displayFields) ? [...rt.displayFields] : [],
      sort: typeof rt.sort === 'string' ? rt.sort.trim() : '',
    });
  }

  return result;
};

/**
 * テンプレート定義内で参照されているテーブル系フィールドコード（SUBTABLE / REFERENCE_TABLE 候補）を収集する。
 */
export const collectReferencedTableCodes = (doc: ReportTemplateDocument): Set<string> => {
  const codes = new Set<string>();
  for (const binding of doc.bindings) {
    if (binding.sourceType === 'subtable-column' && binding.subtableCode) {
      codes.add(binding.subtableCode);
    }
  }
  if (doc.subtablePagination.enabled && doc.subtablePagination.subtableCode) {
    codes.add(doc.subtablePagination.subtableCode);
  }
  for (const repeater of doc.subtableRepeaters ?? []) {
    if (repeater.subtableCode) {
      codes.add(repeater.subtableCode);
    }
  }
  return codes;
};

const NUMERIC_KEY_FIELD_TYPES = new Set(['NUMBER', 'CALC', 'RECORD_NUMBER']);
const CASE_INSENSITIVE_KEY_FIELD_TYPES = new Set(['SINGLE_LINE_TEXT', 'LINK']);

/**
 * 結合条件フィールドから「クエリ送信用キー値」と「照合用正規化キー」を型別に抽出する。
 * - RECORD_NUMBER: アプリコード付き（"ORD-12"）でも数値 ID（"12"）へ正規化
 * - NUMBER / CALC: 文字列ベースで数値正規化（"100" と "100.00" を等価扱い）
 * - SINGLE_LINE_TEXT / LINK: 前後空白は保持し、照合キーのみ小文字化して kintone の大文字小文字非区別と一致させる
 */
export const extractConditionKeyInfo = (params: {
  record: kintoneAPI.RecordData;
  fieldCode: string;
  fieldType?: string;
  counterpartFieldType?: string;
}): { queryValue: string; matchKey: string } | null => {
  const { record, fieldCode, fieldType, counterpartFieldType } = params;
  const field = record[fieldCode];
  const resolvedType = fieldType ?? field?.type;

  // RECORD_NUMBER は $id があれば数値IDを優先し、なければフィールド値末尾から数値部分を抽出
  if (resolvedType === 'RECORD_NUMBER') {
    const idRaw =
      record.$id && (typeof record.$id.value === 'string' || typeof record.$id.value === 'number')
        ? String(record.$id.value).trim()
        : '';
    const fieldRaw =
      field && (typeof field.value === 'string' || typeof field.value === 'number')
        ? String(field.value)
        : '';
    const numericId = idRaw ? normalizeNumericKeyString(idRaw) : extractRecordNumberId(fieldRaw);
    if (!numericId) return null;
    return { queryValue: numericId, matchKey: numericId };
  }

  if (!field || field.value === null || field.value === undefined) {
    return null;
  }

  let raw: string;
  if (typeof field.value === 'string') {
    if (field.value === '') return null;
    raw = field.value;
  } else if (typeof field.value === 'number') {
    raw = String(field.value);
  } else if (
    typeof field.value === 'object' &&
    !Array.isArray(field.value) &&
    'code' in field.value
  ) {
    const code = String(field.value.code ?? '');
    if (code === '') return null;
    raw = code;
  } else {
    return null;
  }

  const isNumericComparison =
    (resolvedType !== undefined && NUMERIC_KEY_FIELD_TYPES.has(resolvedType)) ||
    (counterpartFieldType !== undefined && NUMERIC_KEY_FIELD_TYPES.has(counterpartFieldType));

  if (isNumericComparison) {
    const normalized = normalizeNumericKeyString(raw);
    if (!normalized) return null;
    return { queryValue: normalized, matchKey: normalized };
  }

  if (resolvedType !== undefined && CASE_INSENSITIVE_KEY_FIELD_TYPES.has(resolvedType)) {
    return { queryValue: raw, matchKey: raw.toLowerCase() };
  }

  return { queryValue: raw, matchKey: raw };
};

const EQUALITY_ONLY_FIELD_TYPES = new Set([
  'DATE',
  'DATETIME',
  'TIME',
  'CREATED_TIME',
  'UPDATED_TIME',
]);

/**
 * 参照先フィールド型に応じた結合キー条件句を構築する。
 * - DATE / DATETIME / TIME / CREATED_TIME / UPDATED_TIME は kintone クエリで `in` 非対応のため `=` を使用
 * - それ以外（文字列・数値・レコード番号・ドロップダウン・ユーザー等）は `in (...)` を使用
 */
export const buildRelatedKeyClause = (params: {
  relatedFieldCode: string;
  keys: readonly string[];
  relatedFieldType?: string;
}): string => {
  const { relatedFieldCode, keys, relatedFieldType } = params;
  if (keys.length === 0) return '';

  const useEqualityOnly =
    relatedFieldType !== undefined && EQUALITY_ONLY_FIELD_TYPES.has(relatedFieldType);
  if (useEqualityOnly) {
    const clauses = keys.map((key) => `${relatedFieldCode} = "${escapeKintoneQueryString(key)}"`);
    return clauses.length === 1 ? (clauses[0] ?? '') : `(${clauses.join(' or ')})`;
  }

  const quoted = keys.map((key) => `"${escapeKintoneQueryString(key)}"`).join(', ');
  return `${relatedFieldCode} in (${quoted})`;
};

export const buildRelatedRecordsQuery = (params: {
  relatedFieldCode: string;
  keys: readonly string[];
  relatedFieldType?: string;
  filterCond: string;
  sort: string;
}): string => {
  const { relatedFieldCode, keys, relatedFieldType, filterCond, sort } = params;
  const keyClause = buildRelatedKeyClause({ relatedFieldCode, keys, relatedFieldType });
  if (!keyClause) return '';

  const trimmedFilter = filterCond.trim();
  const trimmedSort = sort.trim();
  const whereClause = trimmedFilter ? `(${keyClause}) and (${trimmedFilter})` : keyClause;
  return trimmedSort ? `${whereClause} order by ${trimmedSort}` : whereClause;
};

/**
 * 件数上限（KEY_BATCH_SIZE）と URI エンコード後クエリ長（HTTP 414 対策）の両方を満たすように
 * 結合キー一覧をチャンク分割する。
 */
export const partitionKeysForQuery = (params: {
  keys: readonly string[];
  relatedFieldCode: string;
  relatedFieldType?: string;
  filterCond: string;
  sort: string;
  maxBatchSize?: number;
  maxEncodedLength?: number;
}): string[][] => {
  const {
    keys,
    relatedFieldCode,
    relatedFieldType,
    filterCond,
    sort,
    maxBatchSize = KEY_BATCH_SIZE,
    maxEncodedLength = MAX_ENCODED_QUERY_LENGTH,
  } = params;

  const chunks: string[][] = [];
  let current: string[] = [];

  for (const key of keys) {
    const candidate = [...current, key];
    const query = buildRelatedRecordsQuery({
      relatedFieldCode,
      keys: candidate,
      relatedFieldType,
      filterCond,
      sort,
    });
    const tooMany = candidate.length > maxBatchSize;
    const tooLong = current.length > 0 && encodeURIComponent(query).length > maxEncodedLength;

    if (tooMany || tooLong) {
      chunks.push(current);
      current = [key];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
};

const fetchPagedRecordsWithTruncation = async (params: {
  appId: string;
  baseQuery: string;
  fields: readonly string[];
  maxRecords: number;
  guestSpaceId?: string;
  signal?: AbortSignal;
  fetchPage: typeof getRecords;
}): Promise<{ records: kintoneAPI.RecordData[]; truncated: boolean }> => {
  const { appId, baseQuery, fields, maxRecords, guestSpaceId, signal, fetchPage } = params;
  const collected: kintoneAPI.RecordData[] = [];
  let offset = 0;
  let truncated = false;
  let lastFetchedCount = 0;

  while (collected.length < maxRecords) {
    signal?.throwIfAborted();
    const remaining = maxRecords - collected.length;
    const pageLimit = Math.min(MAX_RECORDS_PER_QUERY_PAGE, remaining + 1);
    const query = `${baseQuery} limit ${pageLimit} offset ${offset}`;
    const { records } = await fetchPage({
      app: appId,
      query,
      fields: fields.length > 0 ? [...fields] : undefined,
      guestSpaceId,
    });
    signal?.throwIfAborted();
    lastFetchedCount = records.length;

    if (records.length === 0) break;

    if (collected.length + records.length > maxRecords) {
      collected.push(...records.slice(0, maxRecords - collected.length));
      truncated = true;
      break;
    }

    collected.push(...records);
    offset += records.length;
    if (records.length < pageLimit) break;
  }

  // maxRecords が 500 の倍数でちょうど満杯だった場合は 1 件だけ追加確認する
  if (
    !truncated &&
    collected.length === maxRecords &&
    lastFetchedCount === MAX_RECORDS_PER_QUERY_PAGE
  ) {
    signal?.throwIfAborted();
    const probe = await fetchPage({
      app: appId,
      query: `${baseQuery} limit 1 offset ${offset}`,
      fields: fields.length > 0 ? [...fields] : undefined,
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
 * 1 件または複数件の親レコードに対して、テンプレート内で使用されている関連レコード一覧の行データを
 * 参照先アプリから動的に解決する（複数レコード時は結合キーの重複排除・URL長制御・超過時二分割で安全取得）。
 */
export const resolveReferenceTablesForRecords = async (params: {
  appId: string;
  document: ReportTemplateDocument;
  records: readonly kintoneAPI.RecordData[];
  guestSpaceId?: string;
  signal?: AbortSignal;
  fetchFormFields?: typeof getFormFields;
  fetchRecordsPage?: typeof getRecords;
  maxRecordsPerParent?: number;
  maxRecordsPerBatch?: number;
}): Promise<ExternalTableRowsMap[]> => {
  const {
    appId,
    document: doc,
    records,
    guestSpaceId,
    signal,
    fetchFormFields = getFormFields,
    fetchRecordsPage = getRecords,
    maxRecordsPerParent = MAX_RELATED_RECORDS_PER_PARENT,
    maxRecordsPerBatch = MAX_RELATED_RECORDS_PER_BATCH,
  } = params;

  const emptyResult: ExternalTableRowsMap[] = records.map(() => ({}));
  if (records.length === 0 || !appId) {
    return emptyResult;
  }

  const usedTableCodes = collectReferencedTableCodes(doc);
  if (usedTableCodes.size === 0) {
    return emptyResult;
  }

  // 既にレコード内に SUBTABLE として存在するコードだけならフォーム定義取得すら不要
  const candidateCodes = Array.from(usedTableCodes).filter(
    (code) => !records.some((rec) => rec[code]?.type === 'SUBTABLE')
  );
  if (candidateCodes.length === 0) {
    return emptyResult;
  }

  signal?.throwIfAborted();
  const { properties } = await fetchFormFields({
    app: appId,
    guestSpaceId,
  });
  signal?.throwIfAborted();

  const candidateSet = new Set(candidateCodes);
  const usedRefMetas = extractReferenceTableMetas(properties).filter((meta) =>
    candidateSet.has(meta.fieldCode)
  );
  if (usedRefMetas.length === 0) {
    return emptyResult;
  }

  // 参照先アプリのフィールド型を取得（DATE/DATETIME/RECORD_NUMBER 判定用・同一アプリは1回のみ）
  const relatedFieldPropsCache = new Map<string, Record<string, kintoneAPI.FieldProperty>>();
  for (const meta of usedRefMetas) {
    if (relatedFieldPropsCache.has(meta.relatedAppId)) continue;
    signal?.throwIfAborted();
    try {
      const res = await fetchFormFields({
        app: meta.relatedAppId,
        guestSpaceId,
      });
      signal?.throwIfAborted();
      relatedFieldPropsCache.set(meta.relatedAppId, res.properties);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error(
        `関連レコード「${meta.label}」(参照先アプリ #${meta.relatedAppId}) のフィールド定義を取得できませんでした。アプリの閲覧権限をご確認ください: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  const results: ExternalTableRowsMap[] = records.map(() => ({}));

  for (const meta of usedRefMetas) {
    signal?.throwIfAborted();
    const sourceFieldType = properties[meta.sourceFieldCode]?.type;
    const relatedProps = relatedFieldPropsCache.get(meta.relatedAppId);
    const relatedFieldType = relatedProps?.[meta.relatedFieldCode]?.type;

    // 親レコードごとの結合キーを型別に抽出し、matchKey 単位で重複排除
    const parentKeyInfos = records.map((rec) =>
      extractConditionKeyInfo({
        record: rec,
        fieldCode: meta.sourceFieldCode,
        fieldType: sourceFieldType,
        counterpartFieldType: relatedFieldType,
      })
    );
    const uniqueQueryByMatchKey = new Map<string, string>();
    for (const info of parentKeyInfos) {
      if (info && !uniqueQueryByMatchKey.has(info.matchKey)) {
        uniqueQueryByMatchKey.set(info.matchKey, info.queryValue);
      }
    }
    const uniqueQueryValues = Array.from(uniqueQueryByMatchKey.values());

    const rowsByMatchKey = new Map<string, SubtableRow[]>();
    if (uniqueQueryValues.length > 0) {
      // 実際にテンプレートで使用されている列＋結合キー列のみを取得して URL 長を抑える
      const boundColumns = new Set<string>();
      for (const b of doc.bindings) {
        if (
          b.sourceType === 'subtable-column' &&
          b.subtableCode === meta.fieldCode &&
          b.subtableColumnCode &&
          b.subtableColumnCode !== SUBTABLE_ROW_NUMBER_COLUMN
        ) {
          for (const col of b.subtableColumnCode.split(',')) {
            const trimmed = col.trim();
            if (trimmed && trimmed !== SUBTABLE_ROW_NUMBER_COLUMN) {
              boundColumns.add(trimmed);
            }
          }
        }
      }

      const neededFields = new Set<string>([
        meta.relatedFieldCode,
        ...(boundColumns.size > 0 ? boundColumns : meta.displayFields),
      ]);
      if (relatedFieldType === 'RECORD_NUMBER') {
        neededFields.add('$id');
      }
      const fieldsList = Array.from(neededFields);

      const fetchChunkWithSplit = async (
        keyChunk: readonly string[]
      ): Promise<kintoneAPI.RecordData[]> => {
        const baseQuery = buildRelatedRecordsQuery({
          relatedFieldCode: meta.relatedFieldCode,
          keys: keyChunk,
          relatedFieldType,
          filterCond: meta.filterCond,
          sort: meta.sort,
        });
        if (!baseQuery) return [];

        const maxForChunk = keyChunk.length === 1 ? maxRecordsPerParent : maxRecordsPerBatch;
        let fetched: { records: kintoneAPI.RecordData[]; truncated: boolean };
        try {
          fetched = await fetchPagedRecordsWithTruncation({
            appId: meta.relatedAppId,
            baseQuery,
            fields: fieldsList,
            maxRecords: maxForChunk,
            guestSpaceId,
            signal,
            fetchPage: fetchRecordsPage,
          });
        } catch (error) {
          if (signal?.aborted) throw error;
          throw new Error(
            `関連レコード「${meta.label}」(参照先アプリ #${meta.relatedAppId}) の取得に失敗しました: ${
              error instanceof Error ? error.message : String(error)
            }`
          );
        }

        if (fetched.truncated) {
          if (keyChunk.length > 1) {
            // バッチ上限超過時は二分割して再帰取得し、他親レコードへの飢餓（明細欠落）を防ぐ
            const mid = Math.ceil(keyChunk.length / 2);
            const left = await fetchChunkWithSplit(keyChunk.slice(0, mid));
            const right = await fetchChunkWithSplit(keyChunk.slice(mid));
            return [...left, ...right];
          }
          throw new Error(
            `関連レコード「${meta.label}」の該当件数が安全上限（${maxRecordsPerParent}件）を超えています。絞り込み条件を設定してください。`
          );
        }

        return fetched.records;
      };

      const initialChunks = partitionKeysForQuery({
        keys: uniqueQueryValues,
        relatedFieldCode: meta.relatedFieldCode,
        relatedFieldType,
        filterCond: meta.filterCond,
        sort: meta.sort,
      });

      for (const keyChunk of initialChunks) {
        const chunkRecords = await fetchChunkWithSplit(keyChunk);
        for (const relRec of chunkRecords) {
          const matchedInfo = extractConditionKeyInfo({
            record: relRec,
            fieldCode: meta.relatedFieldCode,
            fieldType: relatedFieldType,
            counterpartFieldType: sourceFieldType,
          });
          if (!matchedInfo) continue;
          const bucket = rowsByMatchKey.get(matchedInfo.matchKey);
          const row = relRec as unknown as SubtableRow;
          if (bucket) {
            bucket.push(row);
          } else {
            rowsByMatchKey.set(matchedInfo.matchKey, [row]);
          }
        }
      }
    }

    records.forEach((_, idx) => {
      const keyInfo = parentKeyInfos[idx];
      const map = results[idx];
      if (!map) return;
      map[meta.fieldCode] = keyInfo ? (rowsByMatchKey.get(keyInfo.matchKey) ?? []) : [];
    });
  }

  return results;
};
