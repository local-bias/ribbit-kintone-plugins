import { getAllRecordsWithId, getRecords, type kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  CACHE_ENVELOPE_VERSION,
  type CacheEnvelope,
  DEFAULT_BASELINE_MAX_AGE_MS,
} from './record-cache';

/**
 * kintoneの更新日時は分単位に丸めて返される場合があるため、
 * 最大更新日時と同じ「分」に更新されたレコードも境界として扱う
 */
const UPDATED_TIME_GRANULARITY_MS = 60 * 1000;

/**
 * 端末とkintoneサーバーの時刻ずれや、同期開始時点で処理中だった長時間の一括処理を吸収するための余裕。
 * 端末の時計がこれ以上進んでいると取りこぼしが起こり得るため大きめに取る。
 * 余裕が大きいほど一括更新の直後に境界レコードを再取得する時間が延びるが、正しさには影響しない
 */
const CLOCK_SKEW_MARGIN_MS = 3 * 60 * 60 * 1000;

/** kintoneのクエリに埋め込める形式(ミリ秒なし・UTC)へ変換する */
const toKintoneDateTime = (ms: number): string =>
  new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

type BoundaryEnvelope = Pick<CacheEnvelope, 'maxUpdatedTime' | 'syncStartedAt' | 'syncWatermark'>;

/**
 * 差分取得の起点となる時刻を返す。空文字の場合は時刻で絞り込まない。
 *
 * 基準時刻(syncWatermark: 同期開始時点のサーバー上の最大更新日時)があればそれを用いる。
 * 取得は$id順に複数ページを読むため、読み終えたページのレコードが取得中に更新され、
 * その後に別のレコードがより新しい時刻で更新されると、取得結果の最大更新日時が先へ進み
 * 前者を取りこぼす。同期開始以降の更新は必ず基準時刻以降の時刻になるため、基準時刻を
 * 起点にすれば取りこぼさない。基準時刻を持たない旧形式・呼び出し側は最大更新日時を用いる
 */
const getBoundaryBase = (envelope: BoundaryEnvelope): string =>
  envelope.syncWatermark ?? envelope.maxUpdatedTime;

/**
 * 起点をずらせない場合の差分取得の起点。
 *
 * 基準時刻がある場合は、その1分前から取得する。更新日時の付与からデータの確定までに
 * わずかなずれがあると、基準時刻より前の時刻を持つ更新が基準時刻の確定後に反映される
 * 可能性があるため(取り直すのは直前1分に更新されたレコードだけなのでコストは小さい)。
 * 基準時刻を持たない旧形式・呼び出し側は、従来どおり最大更新日時を起点にする
 */
const getNonStrictBoundaryStart = (envelope: BoundaryEnvelope): string => {
  const { syncWatermark } = envelope;
  if (syncWatermark === undefined) {
    return envelope.maxUpdatedTime;
  }
  const watermarkMs = Date.parse(syncWatermark);
  return Number.isNaN(watermarkMs)
    ? syncWatermark
    : toKintoneDateTime(watermarkMs - UPDATED_TIME_GRANULARITY_MS);
};

/**
 * 差分取得の起点を「基準時刻の1分後」へずらせる場合に、その日時を返す。ずらせない場合はnull。
 *
 * 差分取得は基準時刻を起点に`>=`で行うため、基準時刻と同じ時刻を持つレコードを
 * 変更の有無に関わらず毎回すべて再取得する。一括登録・一括更新の直後は数万件が同時刻に並び、
 * 変更が無くても大量のリクエストが発生する。
 *
 * 前回の同期開始時刻が基準時刻(+丸め幅+時刻ずれの余裕)より後であれば、同期開始より前の
 * 更新は取得済みであり、同期開始以降の更新は必ず基準時刻の1分後以降の時刻になるため、
 * 起点を1分後へずらしても取りこぼしは起きない。`>`ではなく1分後の`>=`とすることで、
 * 更新日時が秒単位・分単位のどちらで比較されても境界の分のレコードを返さない。
 *
 * 同期開始時刻が現在より未来の場合は、同期時に端末の時計が進んでいたとみなし信頼しない
 */
export const getStrictBoundaryStart = (
  envelope: BoundaryEnvelope,
  now: number = Date.now()
): string | null => {
  const base = getBoundaryBase(envelope);
  const { syncStartedAt } = envelope;
  if (!base || syncStartedAt === undefined || syncStartedAt > now) {
    return null;
  }
  const baseMs = Date.parse(base);
  if (Number.isNaN(baseMs)) {
    return null;
  }
  const boundaryMs = baseMs + UPDATED_TIME_GRANULARITY_MS;
  return syncStartedAt - CLOCK_SKEW_MARGIN_MS > boundaryMs ? toKintoneDateTime(boundaryMs) : null;
};

export const canUseStrictUpdatedTimeBoundary = (
  envelope: BoundaryEnvelope,
  now: number = Date.now()
): boolean => getStrictBoundaryStart(envelope, now) !== null;

/** 絞り込み条件に一致するレコードのうち最新のものを1件だけ取得するクエリ */
const buildLatestRecordQuery = (filterQuery: string, updatedFieldCode: string): string =>
  [stripTrailingOrderBy(filterQuery), `order by ${updatedFieldCode} desc limit 1`]
    .filter(Boolean)
    .join(' ');

const getUpdatedTimeValue = (
  record: kintoneAPI.RecordData | undefined,
  updatedFieldCode: string
): string => {
  const value = (record?.[updatedFieldCode] as { value?: unknown } | undefined)?.value;
  return typeof value === 'string' ? value : '';
};

/**
 * 全件取得を始める前に、同期開始時点のサーバー上の最大更新日時(基準時刻)を取得する。
 * 一致するレコードが無い場合は空文字を返す
 */
export const fetchSyncWatermark = async (params: {
  app: string;
  guestSpaceId: string | undefined;
  filterQuery: string;
  updatedFieldCode: string;
  debug?: boolean;
}): Promise<string> => {
  const { app, guestSpaceId, filterQuery, updatedFieldCode, debug = false } = params;
  const { records } = await getRecords({
    app,
    query: buildLatestRecordQuery(filterQuery, updatedFieldCode),
    fields: ['$id', updatedFieldCode],
    guestSpaceId,
    debug,
  });
  return getUpdatedTimeValue(records[0], updatedFieldCode);
};

/**
 * 差分同期の基準となる全件取得から一定期間が経過し、全件取得し直すべきかを判定する。
 *
 * 全件取得時刻を持たない旧形式のキャッシュも期限切れとする。旧版では書き戻しのたびに
 * 最大更新日時を行から計算し直しており、他ユーザーの更新を取りこぼした状態が
 * 保存されている可能性があるため、引き継がずに一度全件取得させる
 */
export const isBaselineExpired = (
  envelope: Pick<CacheEnvelope, 'baselineFetchedAt'>,
  now: number = Date.now(),
  maxAgeMs: number = DEFAULT_BASELINE_MAX_AGE_MS
): boolean => {
  const { baselineFetchedAt } = envelope;
  if (baselineFetchedAt === undefined || baselineFetchedAt > now) {
    return true;
  }
  return now - baselineFetchedAt > maxAgeMs;
};

/**
 * 差分同期で変更が無かった(unchanged)場合に、エンベロープを保存し直すべきかを判定する。
 *
 * 保存のたびに全レコードを書き込むため、保存し直すことで次回から差分取得の起点を
 * ずらせるようになる場合(境界レコードの再取得を止められる場合)にのみ保存する
 */
export const shouldPersistUnchangedEnvelope = (params: {
  cached: CacheEnvelope;
  next: CacheEnvelope;
  now?: number;
}): boolean => {
  const { cached, next, now = Date.now() } = params;
  return (
    !canUseStrictUpdatedTimeBoundary(cached, now) && canUseStrictUpdatedTimeBoundary(next, now)
  );
};

/**
 * TODAY()等の相対日付関数を含むクエリは、レコードの編集を伴わないメンバーシップの変化
 * (日付が変わることで対象から外れる/入る)を差分取得で検知できない。
 * この場合は安価な整合性チェックをスキップし、必ず$idによるメンバーシップ照合を行う。
 */
const VOLATILE_QUERY_FUNCTION_PATTERN =
  /\bTODAY\s*\(|\bNOW\s*\(|\bFROM_TODAY\s*\(|\bTHIS_WEEK\s*\(|\bTHIS_MONTH\s*\(|\bLAST_MONTH\s*\(|\bTHIS_YEAR\s*\(/i;

export const hasVolatileQueryFunction = (filterQuery: string): boolean =>
  VOLATILE_QUERY_FUNCTION_PATTERN.test(filterQuery);

export const findUpdatedTimeFieldCode = (properties: kintoneAPI.FieldProperties): string | null => {
  const updatedTimeProperty = Object.values(properties).find(
    (property) => property.type === 'UPDATED_TIME'
  );
  return updatedTimeProperty?.code ?? null;
};

export const joinQueryConditions = (...parts: string[]): string => {
  const nonEmptyParts = parts.map((part) => part.trim()).filter((part) => part.length > 0);
  if (nonEmptyParts.length === 0) {
    return '';
  }
  return nonEmptyParts.map((part) => `(${part})`).join(' and ');
};

const isOrderByKeywordAt = (query: string, index: number): boolean => {
  if (!/^order\s+by\b/i.test(query.slice(index))) {
    return false;
  }
  const before = query[index - 1];
  return before === undefined || /\s/.test(before);
};

/**
 * kintoneのクエリ文法上、order byは条件式全体の末尾にのみ許される修飾句であり、
 * 括弧で囲んで他の条件とAND結合することはできない。
 * filterQueryを追加条件と合成する前に、末尾のorder by句を取り除く。
 *
 * 文字列リテラル(ダブルクォート)内に偶然「order by」という文字列が含まれていても
 * 誤って除去しないよう、引用符で囲まれた区間は走査対象から除外する。
 */
export const stripTrailingOrderBy = (query: string): string => {
  let inQuote = false;
  for (let i = 0; i < query.length; i++) {
    const char = query[i];
    if (char === '"' && query[i - 1] !== '\\') {
      inQuote = !inQuote;
      continue;
    }
    if (!inQuote && isOrderByKeywordAt(query, i)) {
      return query.slice(0, i).trim();
    }
  }
  return query.trim();
};

const getRecordId = (record: kintoneAPI.RecordData): string => {
  const idField = record.$id as { value?: unknown } | undefined;
  return typeof idField?.value === 'string' ? idField.value : '';
};

const isDeepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => isDeepEqual(item, b[index]));
  }
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  return aKeys.every(
    (key) =>
      Object.hasOwn(b, key) &&
      isDeepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
  );
};

/**
 * 差分取得の結果に「実際の変更」が含まれるかを判定する。
 *
 * 差分クエリは、起点をずらすと取りこぼしが起こり得る間(getStrictBoundaryStart参照)は
 * 最大更新日時を起点に`>=`で境界値を含める。その場合はキャッシュ時点の最大更新日時を持つレコード自身が毎回返却され、
 * 「差分が空でない = 変更あり」とは判定できない(変更が無くても非空になる)。
 * キャッシュ済みの同一$idレコードと内容が一致するものは変更なしとみなす。
 */
const hasActualChange = (
  cachedRecords: kintoneAPI.RecordData[],
  changed: kintoneAPI.RecordData[]
): boolean => {
  if (changed.length === 0) {
    return false;
  }
  const cachedById = new Map(cachedRecords.map((record) => [getRecordId(record), record]));
  return changed.some((record) => {
    const cachedRecord = cachedById.get(getRecordId(record));
    return cachedRecord === undefined || !isDeepEqual(cachedRecord, record);
  });
};

/**
 * $idでupsertし、getAllRecordsWithIdが前提とする$id降順を維持する。
 * 呼び出し側は未変更レコードがbase由来の同一オブジェクト参照のまま返る前提に依存している
 * (TableRow化のコスト再利用等)ため、変更する場合は参照同一性を崩さないよう注意する
 */
export const mergeRecordsById = (
  base: kintoneAPI.RecordData[],
  incoming: kintoneAPI.RecordData[]
): kintoneAPI.RecordData[] => {
  const merged = new Map<string, kintoneAPI.RecordData>();
  for (const record of base) {
    merged.set(getRecordId(record), record);
  }
  for (const record of incoming) {
    merged.set(getRecordId(record), record);
  }
  return [...merged.values()].sort((a, b) => Number(getRecordId(b)) - Number(getRecordId(a)));
};

export const getMaxUpdatedTime = (
  records: kintoneAPI.RecordData[],
  updatedFieldCode: string
): string | null => {
  let max: string | null = null;
  // 文字列としての大小比較(value > max)は、秒精度とミリ秒精度が混在すると誤った結果になる
  // (例: "…:00Z" は "…:00.500Z" より時系列で先だが、'.'(0x2E) < 'Z'(0x5A) のため文字列比較では後者が勝る)。
  // 実時刻としての大小を比較するため、エポックミリ秒に変換してから比較する
  let maxMs = -Infinity;
  for (const record of records) {
    const field = record[updatedFieldCode] as { value?: unknown } | undefined;
    const value = field?.value;
    if (typeof value !== 'string') {
      continue;
    }
    const ms = Date.parse(value);
    if (Number.isNaN(ms)) {
      continue;
    }
    if (ms > maxMs) {
      maxMs = ms;
      max = value;
    }
  }
  return max;
};

type RevalidateCacheParams = {
  srcAppId: string;
  srcSpaceId: string | null;
  isSrcAppGuestSpace: boolean;
  filterQuery: string;
  /** undefinedの場合、初回取得時と同じく全フィールドを差分取得の対象にする */
  fields: string[] | undefined;
  updatedFieldCode: string;
  cached: CacheEnvelope;
  configHash: string;
  /**
   * 今回の同期を開始した時刻。渡した場合のみエンベロープへ記録し、次回以降の差分取得で
   * 起点をずらせるようになる(getStrictBoundaryStart)。省略時は従来どおり最大更新日時を起点にし続ける
   */
  syncStartedAt?: number;
  debug?: boolean;
};

export type RevalidateCacheResult =
  | { needsFullRefetch: true }
  | {
      needsFullRefetch: false;
      /** trueの場合、前回キャッシュからレコードの追加・更新・削除が一切なかったことを示す。
       * 呼び出し側はatomの再設定・エンベロープの再保存を省略してよい */
      unchanged: boolean;
      records: kintoneAPI.RecordData[];
      envelope: CacheEnvelope;
    };

/**
 * 差分取得の結果だけで、現在の一致レコードの全件が揃っているかを判定する。
 *
 * 全件削除→全件再登録や全件上書きの直後は差分取得が全件を返すため、キャッシュとマージすると
 * 削除済みレコードが残って件数が合わず、全件を取り直す(またはメンバーシップ照合する)ことになる。
 * これを避けるため、次の両方を満たす場合に限り差分をそのまま全件として扱う。
 *
 * - 差分の件数(重複除去後)がサーバー総件数と一致する
 * - 差分の範囲外(更新日時 < 起点)に一致するレコードが無い
 *
 * 件数の一致だけでは、差分取得と件数取得の間の削除で偶然件数が合った場合に、差分の範囲外の
 * 既存レコードを削除済みとして落とし、以降の件数照合でも検知できなくなるため、範囲外の件数も確認する。
 * 範囲外が0件であれば、現在も一致するレコードのうち差分に無いものは、同期中に作成・更新された
 * ものに限られる。基準時刻(syncStartedAt)を渡す呼び出し側では、これらは次回の差分取得で回収される。
 * 差分取得が読んだ後に削除されたレコードが件数の相殺でキャッシュに残った場合も、次回の差分取得で
 * 上記のレコードが再び現れるため、件数照合で検知される。
 * 総件数・範囲外の件数を取得できなかった場合は判定せず、従来の照合に任せる
 */
const isChangedRecordSetComplete = async (params: {
  app: string;
  guestSpaceId: string | undefined;
  normalizedFilterQuery: string;
  updatedFieldCode: string;
  changedFrom: string;
  changedIds: Set<string>;
  totalCount: string | null | undefined;
  debug: boolean;
}): Promise<boolean> => {
  const { app, guestSpaceId, normalizedFilterQuery, updatedFieldCode, changedFrom, debug } = params;
  if (params.totalCount == null || params.changedIds.size !== Number(params.totalCount)) {
    return false;
  }
  // 起点が無い場合、差分取得は絞り込み条件のみで行われ範囲外が存在しない
  if (!changedFrom) {
    return true;
  }
  const outsideQuery = joinQueryConditions(
    normalizedFilterQuery,
    `${updatedFieldCode} < "${changedFrom}"`
  );
  try {
    const { totalCount: outsideCount } = await getRecords({
      app,
      query: `${outsideQuery} limit 1`,
      fields: ['$id'],
      totalCount: true,
      guestSpaceId,
      debug,
    });
    return outsideCount != null && Number(outsideCount) === 0;
  } catch (error) {
    // 近道は最適化のため、補助的な件数取得の失敗で同期全体を失敗させず、従来の照合に任せる
    debug &&
      console.warn(
        '差分の範囲外の件数を取得できなかったため、従来の照合で整合性を確認します',
        error
      );
    return false;
  }
};

/**
 * キャッシュ済みレコードを「更新日時 >= 前回の最大更新日時(または安全な場合はその1分後)」の差分取得でマージし、
 * サーバー側の総件数と突き合わせて削除・フィルタ離脱を検知する。
 *
 * - filterQueryが空の場合: 削除は必ず件数を減らすため、件数の一致だけで整合性を保証できる
 * - filterQueryが非空の場合: フィルタ対象から外れた編集は差分取得に現れずキャッシュに残留しうる(ゴースト)ため、
 *   件数不一致または揮発関数を含む場合に$idのみのメンバーシップ照合を追加で行いゴーストを除去する
 *
 * どちらの場合も、整合性が取れないと判断した場合は全件再取得を要求する。
 * ただし差分取得だけで現在の全件が揃っている場合(isChangedRecordSetComplete)は、
 * キャッシュとマージせず差分をそのまま全件とし、照合・全件再取得を省略する
 */
export const revalidateCache = async (
  params: RevalidateCacheParams
): Promise<RevalidateCacheResult> => {
  const {
    srcAppId,
    srcSpaceId,
    isSrcAppGuestSpace,
    filterQuery,
    fields,
    updatedFieldCode,
    cached,
    configHash,
    syncStartedAt,
    debug = false,
  } = params;
  const guestSpaceId = isSrcAppGuestSpace ? (srcSpaceId ?? undefined) : undefined;

  // 前回キャッシュ時点でレコードが0件だった場合、maxUpdatedTimeは空文字になる。
  // kintoneの日時フィールド比較は空文字を受け付けずAPIエラーになるため、
  // この場合は時刻での絞り込みを行わずfilterQueryのみで現在の一致レコードを取得する
  // (差分の基準となる前回データが無いため、一致するレコード全てが「新規」扱いになる)
  // order by句は絞り込み条件ではなく並び替えの指定であり、条件の有無の判定にも
  // 差分クエリの合成にも使えない。getQuery()は並び替えのみのビューでも
  // "order by レコード番号 desc" を返すため、除去せずに条件として扱うと
  // 「絞り込みなし」のビューが常に高コストなメンバーシップ照合の経路へ入ってしまう
  const normalizedFilterQuery = stripTrailingOrderBy(filterQuery);
  const changedFrom = getStrictBoundaryStart(cached) ?? getNonStrictBoundaryStart(cached);
  const changedQuery = changedFrom
    ? joinQueryConditions(normalizedFilterQuery, `${updatedFieldCode} >= "${changedFrom}"`)
    : normalizedFilterQuery;
  // 次回の差分取得の起点(基準時刻)は、差分取得より前に確定させる。並行して取得すると、
  // 差分取得で読み終えたレコードがその後に更新され、さらに別のレコードがより新しい時刻で
  // 更新された場合に、基準時刻が前者の更新時刻を飛び越えて取りこぼすため。
  // 同期開始時刻を渡さない呼び出し側(基準時刻を使わない)は従来どおり取得しない
  const syncWatermark =
    syncStartedAt === undefined
      ? undefined
      : await fetchSyncWatermark({
          app: srcAppId,
          guestSpaceId,
          filterQuery,
          updatedFieldCode,
          debug,
        });
  // 差分取得と件数取得は並行実行し、両者の間で状態が変化するレース窓を縮める
  // (件数取得を先に済ませると、その後の追加で件数が合わず全件再取得に倒れやすくなる)
  const [changed, { totalCount }] = await Promise.all([
    getAllRecordsWithId({
      app: srcAppId,
      condition: changedQuery,
      fields,
      guestSpaceId,
      debug,
    }),
    getRecords({
      app: srcAppId,
      query: `${filterQuery} limit 1`,
      fields: ['$id'],
      totalCount: true,
      guestSpaceId,
      debug,
    }),
  ]);

  const serverCount = Number(totalCount ?? 0);
  const changedIds = new Set(changed.map((record) => getRecordId(record)));
  const isChangedComplete = await isChangedRecordSetComplete({
    app: srcAppId,
    guestSpaceId,
    normalizedFilterQuery,
    updatedFieldCode,
    changedFrom,
    changedIds,
    totalCount,
    debug,
  });

  // 差分だけで全件が揃う場合はキャッシュとマージしない(キャッシュにしか無いレコードは削除済み)
  let merged = isChangedComplete
    ? mergeRecordsById([], changed)
    : mergeRecordsById(cached.records, changed);
  // 差分取得は境界値(>=)を含む場合があるため、件数ではなく内容の差分で変更有無を判定する
  let recordsChanged = hasActualChange(cached.records, changed);

  if (isChangedComplete) {
    if (cached.records.some((record) => !changedIds.has(getRecordId(record)))) {
      recordsChanged = true;
    }
  } else if (!normalizedFilterQuery) {
    if (serverCount !== merged.length) {
      return { needsFullRefetch: true };
    }
  } else {
    const isConsistent =
      !recordsChanged &&
      serverCount === merged.length &&
      !hasVolatileQueryFunction(normalizedFilterQuery);

    if (!isConsistent) {
      // getAllRecordsWithIdは内部で$id順のページネーション条件を自前で付与するため、
      // filterQuery側の末尾order by句(特に大文字ORDER BYはkintone-utilities内部のstripが
      // 大文字小文字を区別せず一致しない場合がある)を先に取り除いておく必要がある
      const membershipRecords = await getAllRecordsWithId({
        app: srcAppId,
        condition: normalizedFilterQuery,
        fields: ['$id'],
        guestSpaceId,
        debug,
      });
      const memberIds = new Set(membershipRecords.map((record) => getRecordId(record)));
      const filtered = merged.filter((record) => memberIds.has(getRecordId(record)));
      // フィルタ対象から外れた/削除されたレコード(ゴースト)が実際に取り除かれた場合のみ変化とみなす
      if (filtered.length !== merged.length) {
        recordsChanged = true;
      }
      merged = filtered;

      if (merged.length !== memberIds.size) {
        return { needsFullRefetch: true };
      }
    }
  }

  const envelope: CacheEnvelope = {
    version: CACHE_ENVELOPE_VERSION,
    savedAt: Date.now(),
    configHash,
    maxUpdatedTime: getMaxUpdatedTime(merged, updatedFieldCode) ?? cached.maxUpdatedTime,
    updatedFieldCode,
    syncStartedAt,
    // 差分同期では全件取得の時刻を更新しない(isBaselineExpiredによる定期的な全件取得の起点)
    baselineFetchedAt: cached.baselineFetchedAt,
    // 同期開始時刻を渡した呼び出し側のみ基準時刻を記録する(省略時は従来どおり最大更新日時を起点にする)
    syncWatermark,
    count: merged.length,
    records: merged,
  };

  return { needsFullRefetch: false, unchanged: !recordsChanged, records: merged, envelope };
};
