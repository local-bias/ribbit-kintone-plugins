import {
  type GetYuruCharaOptions,
  getFieldValueAsString,
  getYuruChara,
  type kintoneAPI,
  sortField,
} from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { smartViewEdition } from '#edition';
import { isDev } from '@/lib/global';
import { getFieldValueAsStringSafely, getQuickSearchString } from '@/lib/kintone';
import type { PluginExtractedSearchCondition } from '@/schema/plugin-config';
import { reuseSortedRows, type SortedRowsResult } from '../lib/reuse-sorted-rows';
import type { TableRow } from '../static';
import { cacheStaleAtom } from './cache';
import { currentAppIdAtom, fieldPropertiesAtom } from './kintone';
import { paginationChunkAtom, paginationIndexAtom } from './pagination';
import {
  defaultSortConditionAtom,
  extractedSearchConditionsAtom,
  pluginConditionAtom,
  validJoinConditionsAtom,
  yuruCharaOptionsAtom,
} from './plugin';
import { searchTextAtom } from './search-text';
import { sortingAtom } from './sorting';

export const allTableRowsAtom = atom<TableRow[]>([]);

export const areAllRecordsReadyAtom = atomFamily((_appId: string) => atom<boolean>(false));

/**
 * キャッシュから表示したレコードを、サーバーと差分同期している処理の数
 *
 * キャッシュを表示した時点で `areAllRecordsReadyAtom` は true になるが、同期が終わるまでは
 * 他のユーザーによる追加・更新・削除が一覧に反映されていない。
 * 一覧の再表示で同期が重なっても、先に終わった側が他方の同期中を打ち消さないよう件数で管理する
 */
export const recordsRevalidatingCountAtom = atom(0);

/**
 * 結合先レコードの取得状況(結合設定ごと)
 *
 * - loading: 取得中、またはキャッシュから表示してサーバーと差分同期している最中
 * - ready: サーバーと同期済みのレコードが揃った
 * - failed: 取得、または差分同期に失敗した(再読み込みまで回復しない)
 *
 * 同じアプリを結合先とする結合設定が複数あっても区別できるよう、`areAllRecordsReadyAtom`
 * (アプリ単位)とは別に管理する
 */
export type JoinedRecordsStatus = 'loading' | 'ready' | 'failed';
export const joinedRecordsStatusAtom = atomFamily((_joinConditionId: string) =>
  atom<JoinedRecordsStatus>('loading')
);

export const areAllCurrentAppRecordsReadyAtom = atom<boolean>((get) => {
  return get(areAllRecordsReadyAtom(get(currentAppIdAtom)));
});

export const joinedAppRecordsAtom = atomFamily((_joinConditionId: string) =>
  atom<kintoneAPI.RecordData[]>([])
);

/**
 * 既定ソートの前回の結果。既定ソートの条件が変わると捨てる
 *
 * 以下のキャッシュはいずれも、モジュール変数ではなく派生 atom の値として持つ。
 * 派生 atom の値は store ごとに保持され、依存する atom が変わったときだけ作り直されるため、
 * store 間で共有されず、条件が変わった後に古い結果を使うこともない
 */
const defaultSortCacheAtom = atom<{ current: SortedRowsResult | null }>((get) => {
  get(defaultSortConditionAtom);
  return { current: null };
});

/**
 * 既定ソート(ビューのソート条件)を適用した行一覧
 *
 * 既定ソートは自アプリのレコードの値だけで並べ、結合先の値を使わないため、結合より上流に置く。
 * これにより結合先レコードの塊が届くたびに全件の既定ソートが走ることを防ぐ
 */
const defaultSortedTableRowsAtom = atom<TableRow[]>((get) => {
  const records = get(allTableRowsAtom);
  const defaultSort = get(defaultSortConditionAtom);

  // レコードの取得途中はチャンク追加のたびにこのatomが再評価されるため、
  // 全件取得が完了するまでソートを行わない(完了時に1度だけソートする)
  const cache = get(defaultSortCacheAtom);
  if (!defaultSort.length || !get(areAllCurrentAppRecordsReadyAtom)) {
    // 取得し直している間に、前の全件の行を持ち続けない
    cache.current = null;
    return records;
  }

  const reused =
    cache.current &&
    reuseSortedRows(
      cache.current,
      records,
      defaultSort.map(({ field }) => field)
    );
  if (reused) {
    cache.current = { input: records, output: reused };
    return reused;
  }

  isDev && console.time('default sorting');

  // reuseSortedRows の前提: 比較の結果は、各行の defaultSort のフィールドの有無・型・値だけで
  // 決まる。行の他の値($id・joined など)を比較に使う場合は、使い回しの判定も合わせて変える
  const sorted = records.toSorted((a, b) => {
    for (const { field, order } of defaultSort) {
      const aValue = a.record[field] as kintoneAPI.Field | undefined;
      const bValue = b.record[field] as kintoneAPI.Field | undefined;
      if (!aValue || !bValue || aValue.value === bValue.value) {
        continue;
      }
      const compared = sortField(aValue, bValue);
      if (order === 'asc') {
        return compared;
      } else {
        return compared * -1;
      }
    }
    return 0;
  });

  isDev && console.timeEnd('default sorting');

  cache.current = { input: records, output: sorted };
  return sorted;
});

/**
 * 結合先レコード => 正規化済みの検索文字列のキャッシュ
 *
 * 1:1 結合では結合時にチャンク到着ごとへ分散して計算し、1:n 結合では
 * アイドル時の事前ウォームアップおよび検索時のオンデマンドで 1 レコードにつき 1 回だけ計算する。
 * 正規化オプションが変わると作り直す
 */
export const joinedQuickSearchCacheAtom = atom<WeakMap<kintoneAPI.RecordData, string>>((get) => {
  get(yuruCharaOptionsAtom);
  return new WeakMap();
});

/**
 * 結合の計算結果のキャッシュ(元の行 => 前回作った結合済みの行)
 *
 * 1:1 結合は結合済みの行の `__quickSearch` に正規化済み結合文字列を連結するため、
 * 1:1 結合が 1 つでもある場合は正規化オプション変更時にも作り直す。
 * すべての結合が 1:n の場合は `__quickSearch` を連結しないため、正規化オプション変更時は再結合しない
 */
const joinedRowCacheAtom = atom<WeakMap<TableRow, TableRow>>((get) => {
  const joinConditions = get(validJoinConditionsAtom);
  if (joinConditions.some((j) => !j.isMultipleRowsEnabled)) {
    get(yuruCharaOptionsAtom);
  }
  return new WeakMap();
});

type JoinedIndexEntry = {
  /** 前回の入力配列(末尾追記の増分更新判定に使用) */
  prevRecords: kintoneAPI.RecordData[];
  /** 結合キー => 結合先レコード配列(外部へ公開済みの配列はミューテートしない) */
  index: Map<string, kintoneAPI.RecordData[]>;
};

/** 結合設定IDごとの結合インデックスキャッシュ。結合設定が変わると作り直す */
const joinedIndexCacheAtom = atom<Map<string, JoinedIndexEntry>>((get) => {
  get(validJoinConditionsAtom);
  return new Map();
});

const EMPTY_JOINED_RECORDS: kintoneAPI.RecordData[] = [];

/** 結合先レコード配列の中身(要素数と各レコードの参照)が一致するか判定する */
const isSameJoinedRecords = (
  a: kintoneAPI.RecordData[] | undefined,
  b: kintoneAPI.RecordData[]
): boolean => {
  if (a === b) {
    return true;
  }
  if (!a || a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
};

/** `next` の先頭が `prev` の全要素と参照一致しているか(チャンクの末尾追記か)判定する */
const isPrefixReferenceEqual = (
  prev: kintoneAPI.RecordData[],
  next: kintoneAPI.RecordData[]
): boolean => {
  if (next.length < prev.length) {
    return false;
  }
  for (let i = 0; i < prev.length; i++) {
    if (prev[i] !== next[i]) {
      return false;
    }
  }
  return true;
};

/**
 * 結合キー => 結合先レコード配列 のインデックスを増分更新・再利用する
 *
 * - 入力配列が同一参照なら O(1) で既存インデックスを返す
 * - 末尾追記(チャンク到着)時は増分のみ反映し、変更があったキーの配列だけをコピーオンライトで差し替える
 * - 置換・途中更新(インライン編集等)時は再構築しつつ、中身が変わらないキーは前回の配列参照を引き継ぐ
 * これにより、未変更キーの配列参照が不変となり、親行ループは O(1) の参照一致比較(===)で済む
 */
const resolveJoinedIndex = (
  cache: Map<string, JoinedIndexEntry>,
  joinCondition: { id: string; dstKeyFieldCode: string; isMultipleRowsEnabled: boolean },
  nextRecords: kintoneAPI.RecordData[]
): Map<string, kintoneAPI.RecordData[]> => {
  const entry = cache.get(joinCondition.id);
  if (entry && entry.prevRecords === nextRecords) {
    return entry.index;
  }

  const { dstKeyFieldCode, isMultipleRowsEnabled } = joinCondition;

  if (entry && isPrefixReferenceEqual(entry.prevRecords, nextRecords)) {
    const { index } = entry;
    const mutatedKeys = new Set<string>();
    for (let i = entry.prevRecords.length; i < nextRecords.length; i++) {
      const joinedRecord = nextRecords[i];
      if (!joinedRecord) {
        continue;
      }
      const key = getFieldValueAsStringSafely(joinedRecord[dstKeyFieldCode]);
      const existing = index.get(key);
      if (!existing) {
        index.set(key, [joinedRecord]);
        mutatedKeys.add(key);
      } else if (isMultipleRowsEnabled) {
        if (mutatedKeys.has(key)) {
          existing.push(joinedRecord);
        } else {
          index.set(key, [...existing, joinedRecord]);
          mutatedKeys.add(key);
        }
      }
    }
    entry.prevRecords = nextRecords;
    return index;
  }

  const nextIndex = new Map<string, kintoneAPI.RecordData[]>();
  for (let i = 0; i < nextRecords.length; i++) {
    const joinedRecord = nextRecords[i];
    if (!joinedRecord) {
      continue;
    }
    const key = getFieldValueAsStringSafely(joinedRecord[dstKeyFieldCode]);
    const existing = nextIndex.get(key);
    if (!existing) {
      nextIndex.set(key, [joinedRecord]);
    } else if (isMultipleRowsEnabled) {
      existing.push(joinedRecord);
    }
  }

  if (entry) {
    for (const [key, arr] of nextIndex) {
      const prevArr = entry.index.get(key);
      if (prevArr && isSameJoinedRecords(prevArr, arr)) {
        nextIndex.set(key, prevArr);
      }
    }
  }

  cache.set(joinCondition.id, { prevRecords: nextRecords, index: nextIndex });
  return nextIndex;
};

/**
 * 結合条件に基づき、各行に結合先レコード一覧を付与した行一覧
 *
 * 結合結果は行の並び順に依存しないため、ユーザーが選んだ列でのソートより上流に配置する。
 * これによりソート切り替えのたびに結合インデックスの再構築が走ることを防ぐ。
 * (ユーザーが選んだ列でのソートは結合先のフィールドでも並べ替えるため、結合より下流に置く)
 *
 * 1:1 結合(isMultipleRowsEnabled=false)は従来通りチャンク到着時に `__quickSearch` へ連結し、
 * オプション無効時の検索性能を変更前と完全に一致させる。
 * 1:n 結合(isMultipleRowsEnabled=true)は巨大文字列連結を避けるため `__quickSearch` へ連結せず、
 * 検索時に `joinedQuickSearchCacheAtom` を参照する。
 *
 * 付与する結合先レコード配列の参照が変わらない行は、前回作った行の参照をそのまま返す。
 * 表の行は参照の一致で描画を省略するため、結合先の塊が届いても変化のない行は描画し直されない
 */
const joinedTableRowsAtom = atom<TableRow[]>((get) => {
  const records = get(defaultSortedTableRowsAtom);
  const joinConditions = get(validJoinConditionsAtom);
  if (!joinConditions.length) {
    return records;
  }

  const joinedRowBySourceRow = get(joinedRowCacheAtom);
  const indexCache = get(joinedIndexCacheAtom);
  const conditionCount = joinConditions.length;

  isDev && console.time('joining');

  const indexes: Map<string, kintoneAPI.RecordData[]>[] = [];
  let hasAnyJoinedRecord = false;
  for (let i = 0; i < conditionCount; i++) {
    const joinCondition = joinConditions[i];
    if (!joinCondition) {
      continue;
    }
    const index = resolveJoinedIndex(
      indexCache,
      joinCondition,
      get(joinedAppRecordsAtom(joinCondition.id))
    );
    indexes.push(index);
    if (index.size > 0) {
      hasAnyJoinedRecord = true;
    }
  }

  // 結合先レコードが1件もない間(取得前)は行オブジェクトの再生成を省略する
  if (!hasAnyJoinedRecord) {
    isDev && console.timeEnd('joining');
    return records;
  }

  const hasSingleJoinCondition = joinConditions.some((j) => !j.isMultipleRowsEnabled);
  const yuruCharaOptions = hasSingleJoinCondition ? get(yuruCharaOptionsAtom) : null;
  const quickSearchByJoinedRecord = hasSingleJoinCondition ? get(joinedQuickSearchCacheAtom) : null;

  const getSingleJoinedQuickSearch = (joinedRecord: kintoneAPI.RecordData): string => {
    if (!quickSearchByJoinedRecord || !yuruCharaOptions) {
      return '';
    }
    let quickSearch = quickSearchByJoinedRecord.get(joinedRecord);
    if (quickSearch === undefined) {
      quickSearch = getYuruChara(getQuickSearchString(joinedRecord), yuruCharaOptions);
      quickSearchByJoinedRecord.set(joinedRecord, quickSearch);
    }
    return quickSearch;
  };

  // 行ループ内で一時配列を作らないよう再利用バッファに各結合条件の参照を格納する
  const matchedBuffer: kintoneAPI.RecordData[][] = new Array(conditionCount);
  const withJoined: TableRow[] = new Array(records.length);

  for (let r = 0; r < records.length; r++) {
    const row = records[r];
    if (!row) {
      continue;
    }
    const previous = joinedRowBySourceRow.get(row);
    let unchanged = previous !== undefined;

    for (let i = 0; i < conditionCount; i++) {
      const joinCondition = joinConditions[i];
      const index = indexes[i];
      if (!joinCondition || !index) {
        continue;
      }
      const key = getFieldValueAsStringSafely(row.record[joinCondition.srcKeyFieldCode]);
      const matched = index.get(key) ?? EMPTY_JOINED_RECORDS;
      matchedBuffer[i] = matched;
      if (unchanged && previous?.joined[joinCondition.id] !== matched) {
        unchanged = false;
      }
    }

    if (unchanged && previous) {
      withJoined[r] = previous;
      continue;
    }

    const joined: TableRow['joined'] = {};
    let quickSearch = row.__quickSearch;
    for (let i = 0; i < conditionCount; i++) {
      const joinCondition = joinConditions[i];
      const matched = matchedBuffer[i];
      if (!joinCondition || !matched) {
        continue;
      }
      joined[joinCondition.id] = matched;
      if (!joinCondition.isMultipleRowsEnabled) {
        const singleRecord = matched[0];
        if (singleRecord) {
          quickSearch += `__${getSingleJoinedQuickSearch(singleRecord)}`;
        }
      }
    }
    const joinedRow: TableRow = { ...row, __quickSearch: quickSearch, joined };
    joinedRowBySourceRow.set(row, joinedRow);
    withJoined[r] = joinedRow;
  }

  isDev && console.timeEnd('joining');

  return withJoined;
});

const JA_COLLATOR = new Intl.Collator('ja');

const sortedTableRowsAtom = atom<TableRow[]>((get) => {
  const records = get(joinedTableRowsAtom);
  const sorting = get(sortingAtom);
  const condition = get(pluginConditionAtom);

  if (!smartViewEdition.features.sortable || !condition?.isSortable || !sorting.field) {
    return records;
  }

  const { field, order, joinConditionId } = sorting;
  // 1:n の複数行展開が有効な結合先列はソート対象外とする
  if (
    joinConditionId &&
    get(validJoinConditionsAtom).find((j) => j.id === joinConditionId)?.isMultipleRowsEnabled
  ) {
    return records;
  }

  isDev && console.time('sorting');

  const sign = order === 'desc' ? -1 : 1;

  // 結合先アプリのフィールドでソートする場合は、自アプリのレコードではなく
  // 行に付与された結合先レコード(row.joined[joinConditionId][0])から値を取得する。
  // 結合先レコードが存在しない行(結合キー不一致)や対象フィールドを持たない行では
  // undefined になるため、文字列化は getSortFieldValue 側で空文字へフォールバックする。
  const getSortField = (row: TableRow): kintoneAPI.Field | undefined =>
    (joinConditionId ? row.joined[joinConditionId]?.[0]?.[field] : row.record[field]) as
      | kintoneAPI.Field
      | undefined;

  // getFieldValueAsString は undefined を渡すと内部で field.type を参照して例外を
  // 投げるため、フィールドが無い場合は空文字を返す。
  const getSortFieldValue = (row: TableRow): string => {
    const value = getSortField(row);
    return value ? getFieldValueAsString(value) : '';
  };

  const fieldType = records.map(getSortField).find((value) => value)?.type;

  // 比較関数内で毎回文字列変換すると O(n log n) 回実行されるため、
  // ソートキーを O(n) で事前に計算してから並べ替える
  let sorted: { row: TableRow }[];
  if (fieldType === 'NUMBER' || fieldType === 'CALC') {
    const keyed = records.map((row) => ({
      row,
      key: Number(getSortFieldValue(row)),
    }));
    keyed.sort((a, b) => {
      const diff = a.key - b.key;
      return Number.isNaN(diff) ? 0 : diff * sign;
    });
    sorted = keyed;
  } else {
    const keyed = records.map((row) => ({
      row,
      key: getSortFieldValue(row),
    }));
    keyed.sort((a, b) => JA_COLLATOR.compare(a.key, b.key) * sign);
    sorted = keyed;
  }

  isDev && console.timeEnd('sorting');

  return sorted.map(({ row }) => row);
});

type RecordPredicate = (record: kintoneAPI.RecordData) => boolean;
type RowPredicate = (row: TableRow) => boolean;

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * 日付・日時フィールドの生値を、一覧の表示と同じローカルタイムゾーン基準の
 * 年月日に変換する。
 *
 * DATETIME / CREATED_TIME / UPDATED_TIME はUTCで保持されており、一覧では
 * `new Date(value).toLocaleString()` でローカルタイムに変換して表示している。
 * 一方で従来の絞り込み（date/month/year）は生値（UTC）への部分一致だったため、
 * 例えばJSTで「2026/03/01 08:00」と表示されるレコード（UTCでは
 * `2026-02-28T23:00:00Z`）が「2026-03」の月検索に一致せず、画面に表示されている
 * レコードが絞り込み結果から漏れていた。表示と判定基準を揃えるため、生値を
 * `new Date()` でローカル値へ変換してから比較する。
 *
 * 日付としてパースできない値（日付系以外のフィールド等）の場合は null を返し、
 * 呼び出し側で従来の部分一致へフォールバックする。
 */
const getLocalDateParts = (raw: string): { year: number; month: number; day: number } | null => {
  if (!raw) {
    return null;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
};

/**
 * 絞り込み検索(text)で使う、フィールド値を正規化した文字列のキャッシュ
 *
 * フィールドコード => レコード => 正規化済みの値。入力値が1文字変わるたびに全行のフィールド値を
 * 正規化し直さないよう、正規化はレコード1件・フィールド1つにつき1回にする。
 * 一覧の更新処理は、変更した行のレコードをオブジェクトごと差し替え、変更しない行の参照を保つため、
 * レコードのオブジェクトをキーにできる(結合先レコードも同様)
 */
type NormalizedFieldValueCache = Map<string, WeakMap<kintoneAPI.RecordData, string>>;

/** 正規化の結果は正規化オプションに依存するため、オプションが変わるとキャッシュを作り直す */
const normalizedFieldValueCacheAtom = atom<NormalizedFieldValueCache>((get) => {
  get(yuruCharaOptionsAtom);
  return new Map();
});

const getFieldNormalizedCache = (
  cache: NormalizedFieldValueCache,
  fieldCode: string
): WeakMap<kintoneAPI.RecordData, string> => {
  let byRecord = cache.get(fieldCode);
  if (!byRecord) {
    byRecord = new WeakMap();
    cache.set(fieldCode, byRecord);
  }
  return byRecord;
};

/**
 * 絞り込み検索条件から、レコード1件を評価する関数を構築する
 *
 * 入力値の正規化(getYuruChara)等の条件側の前処理をレコードのループ外で
 * 1回だけ行うための分離。常にtrueとなる条件は null を返し、評価対象から除外する。
 */
const buildExtractedSearchRecordPredicate = (
  searchCondition: PluginExtractedSearchCondition,
  params: {
    yuruCharaOptions: GetYuruCharaOptions;
    fieldType?: kintoneAPI.FieldPropertyType;
    normalizedFieldValueCache: NormalizedFieldValueCache;
  }
): RecordPredicate | null => {
  const { type, value, fieldCode } = searchCondition;
  if (!fieldCode || !value) {
    return null;
  }

  switch (type) {
    case 'text': {
      const words = getYuruChara(value as string, params.yuruCharaOptions)
        .split(/\s+/g)
        .filter(Boolean);
      if (!words.length) {
        return null;
      }
      const byRecord = getFieldNormalizedCache(params.normalizedFieldValueCache, fieldCode);
      const { yuruCharaOptions } = params;
      return (record) => {
        const field = record[fieldCode];
        if (!field) {
          return true;
        }
        let fieldValue = byRecord.get(record);
        if (fieldValue === undefined) {
          fieldValue = getYuruChara(getFieldValueAsString(field), yuruCharaOptions);
          byRecord.set(record, fieldValue);
        }
        return words.every((word) => fieldValue.includes(word));
      };
    }
    case 'autocomplete': {
      return (record) => {
        const field = record[fieldCode];
        return !field || getFieldValueAsString(field) === (value as string);
      };
    }
    case 'multi-select': {
      const values = Array.isArray(value) ? value : [];
      if (!values.length) {
        return null;
      }
      const valueSet = new Set(values);
      if (params.fieldType === 'CHECK_BOX' || params.fieldType === 'MULTI_SELECT') {
        return (record) => {
          const field = record[fieldCode];
          if (!field) {
            return true;
          }
          const fieldValues = (field as { value: string[] }).value;
          return Array.isArray(fieldValues) && fieldValues.some((fv) => valueSet.has(fv));
        };
      }
      return (record) => {
        const field = record[fieldCode];
        return !field || valueSet.has(getFieldValueAsString(field));
      };
    }
    case 'date': {
      const target = (value as string).slice(0, 10); // YYYY-MM-DD
      return (record) => {
        const field = record[fieldCode];
        if (!field) {
          return true;
        }
        const raw = getFieldValueAsString(field);
        const parts = getLocalDateParts(raw);
        if (!parts) {
          return raw.includes(target);
        }
        return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}` === target;
      };
    }
    case 'month': {
      const target = (value as string).slice(0, 7); // YYYY-MM
      return (record) => {
        const field = record[fieldCode];
        if (!field) {
          return true;
        }
        const raw = getFieldValueAsString(field);
        const parts = getLocalDateParts(raw);
        if (!parts) {
          return raw.includes(target);
        }
        return `${parts.year}-${pad2(parts.month)}` === target;
      };
    }
    case 'year': {
      const target = (value as string).slice(0, 4); // YYYY
      return (record) => {
        const field = record[fieldCode];
        if (!field) {
          return true;
        }
        const raw = getFieldValueAsString(field);
        const parts = getLocalDateParts(raw);
        if (!parts) {
          return raw.includes(target);
        }
        return String(parts.year) === target;
      };
    }
    default: {
      return null;
    }
  }
};

/**
 * 絞り込み検索条件から、行1件を評価する関数を構築する
 *
 * 結合先アプリのフィールドを対象とする条件では、行に付与された結合先レコード配列を評価し、
 * 1:n で複数レコードがある場合はいずれか 1 件でも条件に一致すればヒットとする。
 * 結合キーに一致するレコードが無い行(空配列)は「値なし」として除外する。
 * (結合先レコードの取得中は呼び出し側で条件の構築自体を見送るため、ここでは
 * 結合処理前の行を保険として素通しするに留める)
 */
const buildExtractedSearchPredicate = (
  searchCondition: PluginExtractedSearchCondition,
  params: {
    yuruCharaOptions: GetYuruCharaOptions;
    fieldType?: kintoneAPI.FieldPropertyType;
    normalizedFieldValueCache: NormalizedFieldValueCache;
    joinConditionId: string | null;
  }
): RowPredicate | null => {
  const recordPredicate = buildExtractedSearchRecordPredicate(searchCondition, params);
  if (!recordPredicate) {
    return null;
  }
  const { joinConditionId } = params;
  // 非結合フィールドは一時配列を作らず自アプリのレコードを直接評価する
  if (!joinConditionId) {
    return (row) => recordPredicate(row.record);
  }
  return (row) => {
    const records = row.joined[joinConditionId];
    if (records === undefined) {
      return true;
    }
    const len = records.length;
    if (len === 0) {
      return false;
    }
    if (len === 1) {
      const first = records[0];
      return first ? recordPredicate(first) : false;
    }
    for (let i = 0; i < len; i++) {
      const joinedRecord = records[i];
      if (joinedRecord && recordPredicate(joinedRecord)) {
        return true;
      }
    }
    return false;
  };
};

/** クイック検索の入力値を正規化し、空白で区切った検索語 */
const quickSearchWordsAtom = atom<string[]>((get) =>
  getYuruChara(get(searchTextAtom), get(yuruCharaOptionsAtom)).split(/\s+/g).filter(Boolean)
);

/** 絞り込みに使われる(値が入力されている)追加の検索フォームの条件 */
type ActiveExtractedSearch = {
  predicate: RowPredicate;
  /** 結合先アプリのフィールドを対象とする場合、その結合設定のID */
  joinConditionId: string | null;
  /** 結合先アプリのフィールドを対象とする場合、そのアプリID */
  dstAppId: string | null;
};

/**
 * 値が入力されている追加の検索フォームの条件
 *
 * 結合先レコードの取得状況は問わない。取得中の結合先を参照する条件を保留するかどうかは、
 * 使用する側で判断する
 */
const activeExtractedSearchesAtom = atom<ActiveExtractedSearch[]>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return [];
  }
  const yuruCharaOptions = get(yuruCharaOptionsAtom);
  const normalizedFieldValueCache = get(normalizedFieldValueCacheAtom);
  const joinConditions = get(validJoinConditionsAtom);

  const maxExtractedInputs = smartViewEdition.limits.maxExtractedInputs;
  const targetInputs =
    maxExtractedInputs !== null
      ? condition.extractedInputs.slice(0, maxExtractedInputs)
      : condition.extractedInputs;

  return targetInputs
    .map((_, i) => get(extractedSearchConditionsAtom(i)))
    .filter((c): c is PluginExtractedSearchCondition => !!c)
    .flatMap((c): ActiveExtractedSearch[] => {
      const joinCondition = c.joinConditionId
        ? joinConditions.find((j) => j.id === c.joinConditionId)
        : undefined;
      // 参照先の結合設定が無効(削除・未設定)な場合、評価する値が存在しないため条件を無視する
      if (c.joinConditionId && !joinCondition) {
        return [];
      }
      const appId = joinCondition?.dstAppId ?? get(currentAppIdAtom);
      const fieldType = get(fieldPropertiesAtom(appId))[c.fieldCode]?.type;
      const predicate = buildExtractedSearchPredicate(c, {
        yuruCharaOptions,
        fieldType,
        normalizedFieldValueCache,
        joinConditionId: joinCondition?.id ?? null,
      });
      if (!predicate) {
        return [];
      }
      return [
        {
          predicate,
          joinConditionId: joinCondition?.id ?? null,
          dstAppId: joinCondition?.dstAppId ?? null,
        },
      ];
    });
});

/**
 * 追加の検索フォームの条件のうち、現時点で絞り込みに適用するもの
 *
 * 結合先レコードの取得が完了するまでは、その結合先を参照する条件を保留する。
 * 結合先レコードはチャンク単位で追加されるため、取得途中は未到着のレコードに
 * 対応する行が「結合先なし」と判定される。この間に絞り込みを適用すると、
 * 取得完了までほとんどの行が除外され、一覧が一時的に空になってしまう
 */
const appliedExtractedSearchPredicatesAtom = atom<RowPredicate[]>((get) =>
  get(activeExtractedSearchesAtom)
    .filter(({ dstAppId }) => !dstAppId || get(areAllRecordsReadyAtom(dstAppId)))
    .map(({ predicate }) => predicate)
);

/**
 * 「検索条件が入力されるまでレコードを表示しない」設定により、レコードを表示していない状態か
 *
 * クイック検索か追加の検索フォームのいずれかで絞り込んでいれば検索中とみなす。
 * 追加の検索フォームの初期値も入力値として扱う。
 * 結合先の取得中で保留している条件しかない場合は、全件を素通しすることになるため検索中とみなさない
 */
export const isAwaitingSearchAtom = atom<boolean>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition?.isHiddenUntilSearched) {
    return false;
  }
  return !get(quickSearchWordsAtom).length && !get(appliedExtractedSearchPredicatesAtom).length;
});

/**
 * 検索待ちの理由
 *
 * - input: 検索条件が未入力
 * - loading: 入力された条件が参照する結合先レコードを取得中
 * - reload: 入力された条件が参照する結合先レコードの取得に失敗しており、再読み込みが必要
 */
export type AwaitingSearchReason = 'input' | 'loading' | 'reload';

/** 検索待ちの理由。検索待ちでない場合は null */
export const awaitingSearchReasonAtom = atom<AwaitingSearchReason | null>((get) => {
  if (!get(isAwaitingSearchAtom)) {
    return null;
  }
  // 検索待ちの間に値が入力されている条件は、いずれも結合先の取得待ちで保留されている
  const pendingJoinConditionIds = get(activeExtractedSearchesAtom).flatMap(({ joinConditionId }) =>
    joinConditionId ? [joinConditionId] : []
  );
  if (!pendingJoinConditionIds.length) {
    return 'input';
  }
  const isFailed = pendingJoinConditionIds.some(
    (id) => get(joinedRecordsStatusAtom(id)) === 'failed'
  );
  return isFailed ? 'reload' : 'loading';
});

/** 検索待ちの間の絞り込み結果。参照を固定し、取得のたびに一覧を再計算させない */
const EMPTY_TABLE_ROWS: TableRow[] = [];

export const filteredTableRowsAtom = atom<TableRow[]>((get) => {
  // 検索待ちの間もソートは進めておき、検索条件を入力した時点ですぐに結果を出せるようにする
  const records = get(sortedTableRowsAtom);
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return records;
  }
  // 一覧に表示しないだけでなく、CSV出力・一括更新などの対象にもしない
  if (get(isAwaitingSearchAtom)) {
    return EMPTY_TABLE_ROWS;
  }

  const words = get(quickSearchWordsAtom);
  const predicates = get(appliedExtractedSearchPredicatesAtom);

  // 有効な検索条件が1つもない場合はフィルター処理自体を省略する
  if (!words.length && !predicates.length) {
    return records;
  }

  isDev && console.time('filtering');

  // 1:n 結合条件が無い場合(JOIN 未使用・1:1 結合のみ)は、従来通り親行の `__quickSearch` のみを
  // 評価する高速パスを通る(WeakMap 参照や結合配列ループを一切発生させない)
  const multipleJoinConditions = words.length
    ? get(validJoinConditionsAtom).filter((j) => j.isMultipleRowsEnabled)
    : [];

  let filtered: TableRow[];
  if (!multipleJoinConditions.length) {
    filtered = records.filter(
      (row) =>
        predicates.every((predicate) => predicate(row)) &&
        words.every((word) => row.__quickSearch.includes(word))
    );
  } else {
    const yuruCharaOptions = get(yuruCharaOptionsAtom);
    const quickSearchByJoinedRecord = get(joinedQuickSearchCacheAtom);
    const multipleJoinIds = multipleJoinConditions.map((j) => j.id);
    const getJoinedQuickSearch = (joinedRecord: kintoneAPI.RecordData): string => {
      let quickSearch = quickSearchByJoinedRecord.get(joinedRecord);
      if (quickSearch === undefined) {
        quickSearch = getYuruChara(getQuickSearchString(joinedRecord), yuruCharaOptions);
        quickSearchByJoinedRecord.set(joinedRecord, quickSearch);
      }
      return quickSearch;
    };

    const matchesQuickSearch = (row: TableRow): boolean => {
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        if (!word || row.__quickSearch.includes(word)) {
          continue;
        }
        let foundInJoined = false;
        for (let c = 0; c < multipleJoinIds.length; c++) {
          const joinId = multipleJoinIds[c];
          const joinedRecords = joinId ? row.joined[joinId] : undefined;
          if (!joinedRecords?.length) {
            continue;
          }
          for (let j = 0; j < joinedRecords.length; j++) {
            const joinedRecord = joinedRecords[j];
            if (joinedRecord && getJoinedQuickSearch(joinedRecord).includes(word)) {
              foundInJoined = true;
              break;
            }
          }
          if (foundInJoined) {
            break;
          }
        }
        if (!foundInJoined) {
          return false;
        }
      }
      return true;
    };

    // 追加検索条件を先に評価して対象行を絞ってからクイック検索を適用する
    filtered = records.filter(
      (row) => predicates.every((predicate) => predicate(row)) && matchesQuickSearch(row)
    );
  }

  isDev && console.timeEnd('filtering');

  return filtered;
});

export const tableRowLengthAtom = atom<number>((get) => {
  const records = get(filteredTableRowsAtom);
  return records.length;
});

/**
 * クイック検索・絞り込み検索を適用する前のレコード総数
 *
 * ページ件数表示で「フィルタを除いた総数」を出すために使用する。
 */
export const unfilteredTableRowLengthAtom = atom<number>((get) => {
  const records = get(sortedTableRowsAtom);
  return records.length;
});

/** ページ数。表示する行が無い場合も1ページとして扱う */
export const paginationCountAtom = atom<number>((get) =>
  Math.max(Math.ceil(get(tableRowLengthAtom) / get(paginationChunkAtom)), 1)
);

/**
 * 表示するページ番号
 *
 * 削除・絞り込み・表示件数の変更でページ数が減っても空のページを表示しないよう、
 * 選択されたページ番号を最終ページまでに収める
 */
export const currentPaginationIndexAtom = atom<number>((get) =>
  Math.min(Math.max(get(paginationIndexAtom), 1), get(paginationCountAtom))
);

export const displayingTableRowsAtom = atom<TableRow[]>((get) => {
  const records = get(filteredTableRowsAtom);
  const index = get(currentPaginationIndexAtom);
  const chunk = get(paginationChunkAtom);

  return records.slice((index - 1) * chunk, index * chunk);
});

/**
 * 絞り込み結果が確定していない理由
 *
 * - loading: 取得・同期の完了を待てば確定する
 * - reload: 取得・同期に失敗しており、一覧を再読み込みするまで確定しない
 */
export type FilteredRowsUnsettledReason = 'loading' | 'reload';

/**
 * 絞り込み結果が確定していない理由。確定している場合は null
 *
 * 全件の取得中は取得済みのレコードだけが、結合先レコードの取得中はその結合先を参照する条件を
 * 保留した状態の結果が `filteredTableRowsAtom` に入る。一括更新のように、絞り込み結果を対象に
 * 取り消せない操作を行う前に、表示中の結果が最終的な対象と一致することを確認するために使用する
 */
export const filteredRowsUnsettledReasonAtom = atom<FilteredRowsUnsettledReason | null>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return 'loading';
  }
  // 差分同期に失敗した場合、表示中の一覧が最新である保証がない
  if (get(cacheStaleAtom)) {
    return 'reload';
  }
  if (!get(areAllCurrentAppRecordsReadyAtom) || get(recordsRevalidatingCountAtom) > 0) {
    return 'loading';
  }

  const joinConditions = get(validJoinConditionsAtom);
  const requiredJoinConditionIds = new Set<string>();
  // クイック検索の対象文字列には全ての結合先の値が含まれるため、検索語がある場合は全ての結合先を待つ
  if (get(searchTextAtom).trim()) {
    for (const { id } of joinConditions) {
      requiredJoinConditionIds.add(id);
    }
  }
  // 値が未入力など、絞り込みに使われない条件は待たない(取得に失敗した結合先で操作を妨げないため)。
  // 結合設定が無効な条件も絞り込み自体に使われないため、取得状況を問わない
  for (const { joinConditionId } of get(activeExtractedSearchesAtom)) {
    if (joinConditionId) {
      requiredJoinConditionIds.add(joinConditionId);
    }
  }

  const statuses = [...requiredJoinConditionIds].map((id) => get(joinedRecordsStatusAtom(id)));
  if (statuses.includes('failed')) {
    return 'reload';
  }
  return statuses.includes('loading') ? 'loading' : null;
});

/** 絞り込み結果が確定しているか */
export const areFilteredRowsSettledAtom = atom<boolean>(
  (get) => get(filteredRowsUnsettledReasonAtom) === null
);

export const isRecordPresentAtom = atom<boolean>((get) => {
  const records = get(filteredTableRowsAtom);
  return !!records.length;
});

export const isOriginalTableShownAtom = atom<boolean>((get) => {
  const areAllRecordsReady = get(areAllCurrentAppRecordsReadyAtom);
  const isRecordPresent = get(isRecordPresentAtom);
  return !areAllRecordsReady || isRecordPresent;
});

/** 検索フォームの選択肢として、レコード群から対象フィールドの値を重複なく抽出する */
const collectFieldValues = (
  records: kintoneAPI.RecordData[],
  fieldCode: string,
  fieldType: kintoneAPI.FieldPropertyType | undefined
): string[] => {
  if (fieldType === 'CHECK_BOX' || fieldType === 'MULTI_SELECT') {
    return [
      ...new Set(
        records.flatMap((record) => {
          const field = record[fieldCode];
          if (!field) return [];
          const fieldValue = (field as { value: string[] }).value;
          return Array.isArray(fieldValue) ? fieldValue : [];
        })
      ),
    ].filter((v) => v);
  }

  return [
    ...new Set(
      records.map((record) => (record[fieldCode] ? getFieldValueAsString(record[fieldCode]) : ''))
    ),
  ].filter((v) => v);
};

/**
 * 追加の検索フォーム(ドロップダウン・複数選択)の選択肢
 *
 * 結合先アプリのフィールドを対象とする場合は、結合先アプリから取得したレコードから
 * 選択肢を抽出する(結合先レコードは自アプリの行に存在するキー値に限定して取得されるため、
 * 一覧に表示され得る値のみが選択肢となる)。
 */
export const autocompleteValuesAtom = atomFamily(
  (params: { fieldCode: string; joinConditionId: string | null }) =>
    atom<string[]>((get) => {
      const { fieldCode, joinConditionId } = params;
      const joinCondition = joinConditionId
        ? get(validJoinConditionsAtom).find((j) => j.id === joinConditionId)
        : undefined;

      if (joinConditionId && !joinCondition) {
        return [];
      }

      const appId = joinCondition?.dstAppId ?? get(currentAppIdAtom);
      const fieldType = get(fieldPropertiesAtom(appId))[fieldCode]?.type;
      const records = joinCondition
        ? get(joinedAppRecordsAtom(joinCondition.id))
        : get(allTableRowsAtom).map((row) => row.record);

      return collectFieldValues(records, fieldCode, fieldType);
    }),
  (a, b) => a.fieldCode === b.fieldCode && a.joinConditionId === b.joinConditionId
);
