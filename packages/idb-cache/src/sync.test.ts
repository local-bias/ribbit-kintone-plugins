import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE_ENVELOPE_VERSION, type CacheEnvelope } from './record-cache';

const { getAllRecordsWithIdMock, getRecordsMock } = vi.hoisted(() => ({
  getAllRecordsWithIdMock: vi.fn(),
  getRecordsMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    getAllRecordsWithId: getAllRecordsWithIdMock,
    getRecords: getRecordsMock,
  };
});

const {
  canUseStrictUpdatedTimeBoundary,
  fetchSyncWatermark,
  findUpdatedTimeFieldCode,
  getMaxUpdatedTime,
  getStrictBoundaryStart,
  hasVolatileQueryFunction,
  isBaselineExpired,
  joinQueryConditions,
  mergeRecordsById,
  revalidateCache,
  shouldPersistUnchangedEnvelope,
  stripTrailingOrderBy,
} = await import('./sync');

const UPDATED_FIELD = '更新日時';

const makeRecord = (
  id: string,
  updatedAt: string,
  extra: Record<string, kintoneAPI.RecordData[string]> = {}
): kintoneAPI.RecordData => ({
  $id: { type: '__ID__', value: id },
  [UPDATED_FIELD]: { type: 'UPDATED_TIME', value: updatedAt },
  ...extra,
});

beforeEach(() => {
  getAllRecordsWithIdMock.mockReset();
  getRecordsMock.mockReset();
});

describe('mergeRecordsById', () => {
  it('$idでupsertし、既存レコードを新しい値で上書きする', () => {
    const base = [makeRecord('1', '2026-01-01T00:00:00Z')];
    const incoming = [makeRecord('1', '2026-02-01T00:00:00Z')];
    const merged = mergeRecordsById(base, incoming);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.[UPDATED_FIELD]?.value).toBe('2026-02-01T00:00:00Z');
  });

  it('新しいレコードを追加する', () => {
    const base = [makeRecord('1', '2026-01-01T00:00:00Z')];
    const incoming = [makeRecord('2', '2026-01-02T00:00:00Z')];
    const merged = mergeRecordsById(base, incoming);
    expect(merged.map((r) => r.$id?.value)).toEqual(['2', '1']);
  });

  it('結果を$id降順でソートする', () => {
    const base = [makeRecord('1', '2026-01-01T00:00:00Z'), makeRecord('3', '2026-01-01T00:00:00Z')];
    const incoming = [makeRecord('2', '2026-01-01T00:00:00Z')];
    const merged = mergeRecordsById(base, incoming);
    expect(merged.map((r) => r.$id?.value)).toEqual(['3', '2', '1']);
  });

  it('incoming内に同一$idの重複があっても1件に正規化する(境界の重複排除)', () => {
    const base = [makeRecord('1', '2026-01-01T00:00:00Z')];
    const incoming = [
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('1', '2026-01-01T00:00:00Z'),
    ];
    const merged = mergeRecordsById(base, incoming);
    expect(merged).toHaveLength(1);
  });

  it('未変更のレコードはbase由来の同一オブジェクト参照を保持する(呼び出し側がTableRowの再利用に依存する契約)', () => {
    const unchanged = makeRecord('1', '2026-01-01T00:00:00Z');
    const base = [unchanged, makeRecord('2', '2026-01-01T00:00:00Z')];
    const incoming = [makeRecord('2', '2026-02-01T00:00:00Z')];
    const merged = mergeRecordsById(base, incoming);
    const mergedUnchanged = merged.find((r) => r.$id?.value === '1');
    expect(mergedUnchanged).toBe(unchanged);
  });
});

describe('getMaxUpdatedTime', () => {
  it('最大の更新日時を返す', () => {
    const records = [
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-03-01T00:00:00Z'),
      makeRecord('3', '2026-02-01T00:00:00Z'),
    ];
    expect(getMaxUpdatedTime(records, UPDATED_FIELD)).toBe('2026-03-01T00:00:00Z');
  });

  it('レコードが空の場合はnullを返す', () => {
    expect(getMaxUpdatedTime([], UPDATED_FIELD)).toBeNull();
  });

  it('秒精度とミリ秒精度が混在していても実時刻として正しい最大値を返す(文字列比較では誤る境界値)', () => {
    const records = [
      // 文字列比較では"…:00Z" > "…:00.500Z"と誤判定されるが、実時刻としては後者が新しい
      makeRecord('1', '2026-01-01T00:00:00.500Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ];
    expect(getMaxUpdatedTime(records, UPDATED_FIELD)).toBe('2026-01-01T00:00:00.500Z');
  });

  it('不正な日時文字列は無視して残りのレコードから最大値を返す', () => {
    const records = [makeRecord('1', 'invalid-date'), makeRecord('2', '2026-01-01T00:00:00Z')];
    expect(getMaxUpdatedTime(records, UPDATED_FIELD)).toBe('2026-01-01T00:00:00Z');
  });
});

describe('hasVolatileQueryFunction', () => {
  it.each([
    'more.更新日 = TODAY()',
    'more.日付 > NOW()',
    'more.日付 = FROM_TODAY(-3, "DAYS")',
    'more.日付 = THIS_MONTH()',
    'more.日付 = THIS_WEEK()',
    'more.日付 = LAST_MONTH()',
    'more.日付 = THIS_YEAR()',
  ])('揮発関数を含むクエリ「%s」を検知する', (query) => {
    expect(hasVolatileQueryFunction(query)).toBe(true);
  });

  it('揮発関数を含まないクエリはfalseを返す', () => {
    expect(hasVolatileQueryFunction('ステータス = "完了"')).toBe(false);
  });

  it('関数呼び出しではない単語の部分一致では誤検知しない', () => {
    expect(hasVolatileQueryFunction('メモ like "TODAYFIELD"')).toBe(false);
  });
});

describe('joinQueryConditions', () => {
  it('複数の条件をandで結合する', () => {
    expect(joinQueryConditions('a = "1"', 'b = "2"')).toBe('(a = "1") and (b = "2")');
  });

  it('空文字列の条件は無視する', () => {
    expect(joinQueryConditions('', 'b = "2"')).toBe('(b = "2")');
  });

  it('すべて空の場合は空文字列を返す', () => {
    expect(joinQueryConditions('', '  ')).toBe('');
  });
});

describe('stripTrailingOrderBy', () => {
  it('末尾のorder by句を取り除く', () => {
    expect(stripTrailingOrderBy('ステータス = "対応中" order by 更新日時 desc')).toBe(
      'ステータス = "対応中"'
    );
  });

  it('order by句を含まない場合はそのまま返す', () => {
    expect(stripTrailingOrderBy('ステータス = "対応中"')).toBe('ステータス = "対応中"');
  });

  it('空文字列の場合は空文字列を返す', () => {
    expect(stripTrailingOrderBy('')).toBe('');
  });

  it('大文字小文字を区別せずorder by句を取り除く', () => {
    expect(stripTrailingOrderBy('ステータス = "対応中" ORDER BY 更新日時 desc')).toBe(
      'ステータス = "対応中"'
    );
  });

  it('文字列リテラル内の"order by"は除去しない(値の一部として保持する)', () => {
    expect(stripTrailingOrderBy('件名 like "purchase order by john"')).toBe(
      '件名 like "purchase order by john"'
    );
  });

  it('文字列リテラル内に"order by"を含みつつ、末尾に実際のorder by句がある場合は末尾のみ取り除く', () => {
    expect(stripTrailingOrderBy('件名 like "purchase order by john" order by 更新日時 desc')).toBe(
      '件名 like "purchase order by john"'
    );
  });
});

describe('findUpdatedTimeFieldCode', () => {
  it('UPDATED_TIME型のフィールドコードを返す(リネーム済みでも対応)', () => {
    const properties = {
      更新した日時: { type: 'UPDATED_TIME', code: '更新した日時', label: '', noLabel: false },
      文字列: {
        type: 'SINGLE_LINE_TEXT',
        code: '文字列',
        label: '',
        noLabel: false,
        required: false,
        unique: false,
        maxLength: '',
        minLength: '',
        defaultValue: '',
        expression: '',
        hideExpression: false,
      },
    } as unknown as kintoneAPI.FieldProperties;
    expect(findUpdatedTimeFieldCode(properties)).toBe('更新した日時');
  });

  it('UPDATED_TIMEフィールドが存在しない場合はnullを返す', () => {
    const properties = {
      文字列: {
        type: 'SINGLE_LINE_TEXT',
        code: '文字列',
        label: '',
        noLabel: false,
        required: false,
        unique: false,
        maxLength: '',
        minLength: '',
        defaultValue: '',
        expression: '',
        hideExpression: false,
      },
    } as unknown as kintoneAPI.FieldProperties;
    expect(findUpdatedTimeFieldCode(properties)).toBeNull();
  });
});

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const BOUNDARY_TIME = '2026-07-01T00:00:00Z';
const BOUNDARY_MS = Date.parse(BOUNDARY_TIME);
/** 安全に`>=`の起点をずらせる(丸め幅1分+時刻ずれの余裕3時間を超える)同期開始時刻 */
const SAFE_SYNC_STARTED_AT = BOUNDARY_MS + 4 * HOUR_MS;

describe('getStrictBoundaryStart / canUseStrictUpdatedTimeBoundary', () => {
  const now = BOUNDARY_MS + 10 * DAY_MS;

  it('前回の同期開始が最大更新日時より十分後なら、最大更新日時の1分後を差分取得の起点にする', () => {
    const envelope = { maxUpdatedTime: BOUNDARY_TIME, syncStartedAt: SAFE_SYNC_STARTED_AT };
    // 更新日時が分単位・秒単位のどちらで比較されても、境界の分のレコードを再取得しない
    expect(getStrictBoundaryStart(envelope, now)).toBe('2026-07-01T00:01:00Z');
    expect(canUseStrictUpdatedTimeBoundary(envelope, now)).toBe(true);
  });

  it('同期開始が最大更新日時から余裕(3時間)の範囲内なら、取りこぼし防止のため起点をずらさない', () => {
    const envelope = { maxUpdatedTime: BOUNDARY_TIME, syncStartedAt: BOUNDARY_MS + 2 * HOUR_MS };
    expect(getStrictBoundaryStart(envelope, now)).toBeNull();
  });

  it('余裕ちょうど(最大更新日時+1分+3時間)の同期開始は安全側に倒して起点をずらさない', () => {
    const syncStartedAt = BOUNDARY_MS + MINUTE_MS + 3 * HOUR_MS;
    expect(
      canUseStrictUpdatedTimeBoundary({ maxUpdatedTime: BOUNDARY_TIME, syncStartedAt }, now)
    ).toBe(false);
    expect(
      canUseStrictUpdatedTimeBoundary(
        { maxUpdatedTime: BOUNDARY_TIME, syncStartedAt: syncStartedAt + 1 },
        now
      )
    ).toBe(true);
  });

  it('同期開始時刻が現在より未来(端末の時計が戻された)場合は、時計を信頼せず起点をずらさない', () => {
    const envelope = { maxUpdatedTime: BOUNDARY_TIME, syncStartedAt: SAFE_SYNC_STARTED_AT };
    expect(canUseStrictUpdatedTimeBoundary(envelope, SAFE_SYNC_STARTED_AT - 1)).toBe(false);
  });

  it('同期開始時刻を持たないキャッシュ(旧形式・lookup-plus)は起点をずらさない', () => {
    expect(canUseStrictUpdatedTimeBoundary({ maxUpdatedTime: BOUNDARY_TIME }, now)).toBe(false);
  });

  it('最大更新日時が空(前回0件)の場合は判定対象外とする', () => {
    expect(
      canUseStrictUpdatedTimeBoundary(
        { maxUpdatedTime: '', syncStartedAt: SAFE_SYNC_STARTED_AT },
        now
      )
    ).toBe(false);
  });
});

describe('isBaselineExpired', () => {
  const maxAgeMs = 7 * DAY_MS;

  it('全件取得から最大保持期間内であれば期限切れにしない', () => {
    expect(
      isBaselineExpired({ baselineFetchedAt: BOUNDARY_MS }, BOUNDARY_MS + 6 * DAY_MS, maxAgeMs)
    ).toBe(false);
  });

  it('全件取得から最大保持期間を超えた場合は期限切れにする(差分同期で検知できない変化の安全網)', () => {
    expect(
      isBaselineExpired({ baselineFetchedAt: BOUNDARY_MS }, BOUNDARY_MS + maxAgeMs + 1, maxAgeMs)
    ).toBe(true);
  });

  it('全件取得時刻を持たない旧形式のキャッシュは期限切れにする(旧版の不整合を引き継がない)', () => {
    expect(isBaselineExpired({}, BOUNDARY_MS, maxAgeMs)).toBe(true);
  });

  it('全件取得時刻が現在より未来(端末の時計が戻された)場合は期限切れにする', () => {
    expect(isBaselineExpired({ baselineFetchedAt: BOUNDARY_MS + 1 }, BOUNDARY_MS, maxAgeMs)).toBe(
      true
    );
  });
});

describe('shouldPersistUnchangedEnvelope', () => {
  const buildEnvelope = (overrides: Partial<CacheEnvelope>): CacheEnvelope => ({
    version: CACHE_ENVELOPE_VERSION,
    savedAt: BOUNDARY_MS,
    configHash: 'hash-a',
    maxUpdatedTime: BOUNDARY_TIME,
    updatedFieldCode: UPDATED_FIELD,
    count: 0,
    records: [],
    ...overrides,
  });

  it('保存し直すことで次回から差分取得の起点をずらせるようになる場合は保存する', () => {
    const now = SAFE_SYNC_STARTED_AT;
    const cached = buildEnvelope({ syncStartedAt: BOUNDARY_MS + MINUTE_MS });
    const next = buildEnvelope({ savedAt: now, syncStartedAt: now });
    expect(shouldPersistUnchangedEnvelope({ cached, next, now })).toBe(true);
  });

  it('既に起点をずらせる場合は、全件の書き込みを避けるため保存を省略する', () => {
    const now = SAFE_SYNC_STARTED_AT + HOUR_MS;
    const cached = buildEnvelope({ syncStartedAt: SAFE_SYNC_STARTED_AT });
    const next = buildEnvelope({ savedAt: now, syncStartedAt: now });
    expect(shouldPersistUnchangedEnvelope({ cached, next, now })).toBe(false);
  });

  it('保存し直しても起点をずらせない(余裕の範囲内)場合は保存を省略する', () => {
    const now = BOUNDARY_MS + HOUR_MS;
    const cached = buildEnvelope({ syncStartedAt: BOUNDARY_MS + MINUTE_MS });
    const next = buildEnvelope({ savedAt: now, syncStartedAt: now });
    expect(shouldPersistUnchangedEnvelope({ cached, next, now })).toBe(false);
  });
});

describe('revalidateCache', () => {
  const baseParams = {
    srcAppId: '1',
    srcSpaceId: null,
    isSrcAppGuestSpace: false,
    fields: ['$id', UPDATED_FIELD],
    updatedFieldCode: UPDATED_FIELD,
    configHash: 'hash-a',
  };

  const buildCached = (
    records: kintoneAPI.RecordData[],
    maxUpdatedTime = '2026-01-01T00:00:00Z'
  ): CacheEnvelope => ({
    version: CACHE_ENVELOPE_VERSION,
    savedAt: Date.now(),
    configHash: 'hash-a',
    maxUpdatedTime,
    updatedFieldCode: UPDATED_FIELD,
    count: records.length,
    records,
  });

  it('filterQueryが空・差分なし・件数一致の場合は整合済みとしてキャッシュをそのまま返す', async () => {
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ]);
    getAllRecordsWithIdMock.mockResolvedValueOnce([]); // 差分取得
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '2' });

    const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.records).toHaveLength(2);
      // 差分・削除ともに無いため、呼び出し側は再描画・再保存を省略してよい
      expect(result.unchanged).toBe(true);
    }
    // メンバーシップ照合(ids-only)は呼ばれない
    expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
  });

  it('差分取得で更新レコードが1件でもあればunchanged=falseを返す', async () => {
    const cached = buildCached([makeRecord('1', '2026-01-01T00:00:00Z')]);
    getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('1', '2026-02-01T00:00:00Z')]);
    // 総件数は1件、差分の範囲外(更新日時 < 起点)は0件
    getRecordsMock.mockImplementation(async ({ query }: { query: string }) => ({
      records: [],
      totalCount: query.includes(`${UPDATED_FIELD} < "`) ? '0' : '1',
    }));

    const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.unchanged).toBe(false);
    }
  });

  it('メンバーシップ照合でゴーストが除去された場合はunchanged=falseを返す', async () => {
    const filterQuery = 'ステータス = "対応中"';
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ]);
    getAllRecordsWithIdMock.mockImplementation(async ({ condition }: { condition: string }) => {
      if (condition === filterQuery) {
        return [makeRecord('2', '2026-01-01T00:00:00Z')];
      }
      return [];
    });
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    const result = await revalidateCache({ ...baseParams, filterQuery, cached });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.unchanged).toBe(false);
    }
  });

  it('filterQueryにorder by句を含む場合、差分取得クエリが壊れない(末尾のorder byを除去してから合成する)', async () => {
    const cached = buildCached([makeRecord('1', '2026-01-01T00:00:00Z')]);
    getAllRecordsWithIdMock.mockResolvedValueOnce([]);
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    await revalidateCache({
      ...baseParams,
      filterQuery: 'ステータス = "対応中" order by 更新日時 desc',
      cached,
    });

    const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
    // order byが合成後の条件の途中に紛れ込み、後続のAND条件が失われていないことを確認する
    expect(condition).toBe('(ステータス = "対応中") and (更新日時 >= "2026-01-01T00:00:00Z")');
    expect(condition).not.toContain('order by');
  });

  it('filterQueryが空・純粋な削除の場合は件数不一致で全件再取得を要求する', async () => {
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ]);
    getAllRecordsWithIdMock.mockResolvedValueOnce([]); // 差分なし(削除は差分取得に現れない)
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' }); // 1件削除された

    const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

    expect(result.needsFullRefetch).toBe(true);
  });

  it('filterQueryが空・削除+作成が同時発生した場合も件数不一致で全件再取得を要求する', async () => {
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
      makeRecord('3', '2026-01-01T00:00:00Z'),
    ]);
    // レコード4が新規作成され差分取得に現れる(レコード1は削除され、差分には現れない)
    getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('4', '2026-03-01T00:00:00Z')]);
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '3' });

    const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

    // マージ後は4件(1,2,3,4)だがサーバー総件数は3件のため不一致を検知する
    expect(result.needsFullRefetch).toBe(true);
  });

  it('filterQueryが非空・差分なし・件数一致・非揮発の場合はメンバーシップ照合をスキップする', async () => {
    const cached = buildCached([makeRecord('1', '2026-01-01T00:00:00Z')]);
    getAllRecordsWithIdMock.mockResolvedValueOnce([]);
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    const result = await revalidateCache({
      ...baseParams,
      filterQuery: 'ステータス = "対応中"',
      cached,
    });

    expect(result.needsFullRefetch).toBe(false);
    expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
  });

  it('filterQueryが非空・フィルタ対象から外れたレコードをゴーストとして除去する', async () => {
    const filterQuery = 'ステータス = "対応中"';
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ]);
    // レコード1がフィルタ対象から外れたため、差分取得(filterQuery込み)には現れない
    getAllRecordsWithIdMock.mockImplementation(async ({ condition }: { condition: string }) => {
      if (condition === filterQuery) {
        return [makeRecord('2', '2026-01-01T00:00:00Z')];
      }
      return [];
    });
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    const result = await revalidateCache({ ...baseParams, filterQuery, cached });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.records.map((r) => r.$id?.value)).toEqual(['2']);
    }
  });

  it('filterQueryが大文字ORDER BYで終わる場合、メンバーシップ照合クエリも壊れない', async () => {
    const filterQuery = 'ステータス = "対応中" ORDER BY 更新日時 desc';
    const strippedQuery = 'ステータス = "対応中"';
    const cached = buildCached([
      makeRecord('1', '2026-01-01T00:00:00Z'),
      makeRecord('2', '2026-01-01T00:00:00Z'),
    ]);
    // レコード1がフィルタ対象から外れたため、差分取得には現れない。
    // メンバーシップ照合クエリはorder byが取り除かれた形で渡されるべき
    getAllRecordsWithIdMock.mockImplementation(async ({ condition }: { condition: string }) => {
      if (condition === strippedQuery) {
        return [makeRecord('2', '2026-01-01T00:00:00Z')];
      }
      return [];
    });
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    const result = await revalidateCache({ ...baseParams, filterQuery, cached });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.records.map((r) => r.$id?.value)).toEqual(['2']);
    }
    const membershipCall = getAllRecordsWithIdMock.mock.calls.find(
      (call) => (call[0] as { condition: string }).condition === strippedQuery
    );
    expect(membershipCall).toBeDefined();
  });

  it('メンバーシップに存在するが取得できないレコードがある場合(相対日付フィルタ等)は全件再取得を要求する', async () => {
    const filterQuery = '日付 = TODAY()';
    const cached = buildCached([makeRecord('1', '2026-01-01T00:00:00Z')]);
    getAllRecordsWithIdMock.mockImplementation(async ({ condition }: { condition: string }) => {
      if (condition === filterQuery) {
        // レコード2がメンバーシップに含まれるが、更新日時が古く差分取得では拾えない
        return [makeRecord('1', '2026-01-01T00:00:00Z'), makeRecord('2', '2020-01-01T00:00:00Z')];
      }
      return [];
    });
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '2' });

    const result = await revalidateCache({ ...baseParams, filterQuery, cached });

    expect(result.needsFullRefetch).toBe(true);
  });

  it('前回0件キャッシュ(maxUpdatedTimeが空文字)の場合、時刻での絞り込みをせずfilterQueryのみで取得する', async () => {
    const cached = buildCached([], '');
    getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('1', '2026-03-01T00:00:00Z')]);
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

    const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
    // 更新日時での絞り込み条件(>=)が含まれない(空文字比較によるkintone APIエラーを回避する)
    expect(condition).toBe('');
    expect(condition).not.toContain(UPDATED_FIELD);

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.records.map((r) => r.$id?.value)).toEqual(['1']);
    }
  });

  it('前回0件キャッシュ・filterQueryが非空の場合も、時刻条件を付けずfilterQueryのみで取得する', async () => {
    const filterQuery = 'ステータス = "対応中"';
    const cached = buildCached([], '');
    const newRecord = makeRecord('1', '2026-03-01T00:00:00Z');
    // 差分取得(1回目)と、changed.length!==0による追加のメンバーシップ照合(2回目)の両方をモックする
    getAllRecordsWithIdMock.mockResolvedValueOnce([newRecord]).mockResolvedValueOnce([newRecord]);
    getRecordsMock.mockResolvedValueOnce({ records: [], totalCount: '1' });

    await revalidateCache({ ...baseParams, filterQuery, cached });

    const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
    expect(condition).toBe(filterQuery);
    expect(condition).not.toContain(UPDATED_FIELD);
  });

  // 差分クエリは同一秒更新の取りこぼしを防ぐため`>=`で境界値を含む。
  // そのため「変更が無くても最大更新日時を持つレコードが必ず1件返る」ことを前提に、
  // 不要なメンバーシップ照合(全件$idスキャン)が発生しないことを担保する
  describe('差分取得が境界値(>=)のレコードのみを返す場合(実質的な変更なし)', () => {
    const boundaryRecord = makeRecord('3', '2026-07-01T00:00:00Z');
    const cachedRecords = [
      boundaryRecord,
      makeRecord('2', '2026-06-01T00:00:00Z'),
      makeRecord('1', '2026-05-01T00:00:00Z'),
    ];
    const unchangedCached = buildCached(cachedRecords, '2026-07-01T00:00:00Z');

    it('絞り込み条件が無く並び替えのみのビューでも、メンバーシップ照合を行わない', async () => {
      // サーバーは境界値を含むため、変更が無くてもレコード3を必ず返す
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', '2026-07-01T00:00:00Z')]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      const result = await revalidateCache({
        ...baseParams,
        // getQuery()は絞り込みの無いビューでもorder by句を返す
        filterQuery: 'order by レコード番号 desc',
        cached: unchangedCached,
      });

      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.unchanged).toBe(true);
      }
    });

    it('絞り込み条件があるビューでも、メンバーシップ照合を行わない', async () => {
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', '2026-07-01T00:00:00Z')]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: 'ステータス = "対応中" order by レコード番号 desc',
        cached: unchangedCached,
      });

      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.unchanged).toBe(true);
      }
    });

    it('前回の同期開始が最大更新日時より十分後なら、最大更新日時の1分後を起点に差分取得する', async () => {
      // 一括登録直後など、最大更新日時と同時刻のレコードが大量にあっても毎回再取得しないことを担保する
      getAllRecordsWithIdMock.mockResolvedValue([]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: { ...unchangedCached, syncStartedAt: SAFE_SYNC_STARTED_AT },
      });

      const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
      expect(condition).toBe(`(${UPDATED_FIELD} >= "2026-07-01T00:01:00Z")`);
      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.unchanged).toBe(true);
      }
    });

    it('前回の同期開始が最大更新日時の直後なら、取りこぼし防止のため最大更新日時を起点にする', async () => {
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', BOUNDARY_TIME)]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: { ...unchangedCached, syncStartedAt: BOUNDARY_MS + MINUTE_MS },
      });

      const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
      expect(condition).toBe(`(${UPDATED_FIELD} >= "${BOUNDARY_TIME}")`);
    });

    it('同期開始時刻を渡した場合はエンベロープに記録し、全件取得時刻は引き継ぐ', async () => {
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', BOUNDARY_TIME)]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });
      const syncStartedAt = BOUNDARY_MS + 30 * MINUTE_MS;

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: { ...unchangedCached, baselineFetchedAt: BOUNDARY_MS },
        syncStartedAt,
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.envelope.syncStartedAt).toBe(syncStartedAt);
        expect(result.envelope.baselineFetchedAt).toBe(BOUNDARY_MS);
      }
    });

    it('同期開始時刻を渡さない呼び出し側(lookup-plus)では記録せず、従来どおりの差分取得を続ける', async () => {
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', '2026-07-05T00:00:00Z')]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: unchangedCached,
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.envelope.syncStartedAt).toBeUndefined();
      }
    });

    it('境界値のレコードが実際に更新されていた場合は変更として検知する', async () => {
      // 同一$idだが内容(更新日時)が異なる = 実際に更新された
      getAllRecordsWithIdMock.mockResolvedValue([makeRecord('3', '2026-07-05T00:00:00Z')]);
      getRecordsMock.mockResolvedValue({ records: [], totalCount: '3' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: unchangedCached,
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.unchanged).toBe(false);
      }
    });
  });

  describe('差分取得だけで現在の全件が揃う場合(一括入れ替え直後)', () => {
    const oldRecords = () => [
      makeRecord('2', '2026-01-01T00:00:00Z'),
      makeRecord('1', '2026-01-01T00:00:00Z'),
    ];

    /** 総件数の取得と、差分の範囲外(更新日時 < 起点)の件数の取得をクエリで振り分ける */
    const mockCounts = (counts: { total: string | null; outside: string | null }) => {
      getRecordsMock.mockImplementation(async ({ query }: { query: string }) => ({
        records: [],
        totalCount: query.includes(`${UPDATED_FIELD} < "`) ? counts.outside : counts.total,
      }));
    };

    const findOutsideCountQuery = (): string | undefined =>
      getRecordsMock.mock.calls
        .map((call) => (call[0] as { query: string }).query)
        .find((query) => query.includes(`${UPDATED_FIELD} < "`));

    it('filterQueryが空・全件削除→全件再登録の場合、全件再取得せず差分を全件として扱う', async () => {
      // 旧レコード1,2は削除され、新規登録された3,4だけが差分取得に現れる
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('4', '2026-03-01T00:00:00Z'),
        makeRecord('3', '2026-03-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records.map((r) => r.$id?.value)).toEqual(['4', '3']);
        expect(result.unchanged).toBe(false);
        expect(result.envelope.count).toBe(2);
      }
      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
      expect(findOutsideCountQuery()).toBe('(更新日時 < "2026-01-01T00:00:00Z") limit 1');
    });

    it('filterQueryが非空・全件削除→全件再登録の場合、メンバーシップ照合を省略する', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('4', '2026-03-01T00:00:00Z'),
        makeRecord('3', '2026-03-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: 'ステータス = "対応中" order by 更新日時 desc',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records.map((r) => r.$id?.value)).toEqual(['4', '3']);
        expect(result.unchanged).toBe(false);
      }
      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
      // 範囲外の件数は、order byを除いた絞り込み条件と合成して取得する
      expect(findOutsideCountQuery()).toBe(
        '(ステータス = "対応中") and (更新日時 < "2026-01-01T00:00:00Z") limit 1'
      );
    });

    it('filterQueryが非空・全件上書きの場合、メンバーシップ照合を省略して更新内容を反映する', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('2', '2026-03-01T00:00:00Z'),
        makeRecord('1', '2026-03-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: 'ステータス = "対応中"',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records.map((r) => r[UPDATED_FIELD]?.value)).toEqual([
          '2026-03-01T00:00:00Z',
          '2026-03-01T00:00:00Z',
        ]);
        expect(result.unchanged).toBe(false);
      }
      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
    });

    it('揮発関数を含むfilterQueryでも、差分だけで全件が揃えばメンバーシップ照合を省略する', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('4', '2026-03-01T00:00:00Z'),
        makeRecord('3', '2026-03-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '日付 = TODAY()',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
    });

    it('一部のレコードだけが削除された場合も、差分に無いレコードを除いてunchanged=falseを返す', async () => {
      const cached = buildCached([makeRecord('3', '2026-03-01T00:00:00Z'), ...oldRecords()]);
      // レコード2,3は内容が変わらず境界値として再取得され、レコード1は削除された
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('3', '2026-03-01T00:00:00Z'),
        makeRecord('2', '2026-01-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({ ...baseParams, filterQuery: '', cached });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records.map((r) => r.$id?.value)).toEqual(['3', '2']);
        expect(result.unchanged).toBe(false);
      }
    });

    it('キャッシュと差分の内容が完全に一致する場合はunchanged=trueを返す', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce(oldRecords());
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records.map((r) => r.$id?.value)).toEqual(['2', '1']);
        expect(result.envelope.count).toBe(2);
        expect(result.unchanged).toBe(true);
      }
    });

    it('filterQueryが空・全件削除された場合、全件再取得せず0件として扱う', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([]);
      mockCounts({ total: '0', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.records).toEqual([]);
        expect(result.unchanged).toBe(false);
      }
    });

    it('キャッシュ・サーバーともに0件の場合はunchanged=trueを返す', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([]);
      mockCounts({ total: '0', outside: null });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached([], ''),
      });

      expect(result.needsFullRefetch).toBe(false);
      if (!result.needsFullRefetch) {
        expect(result.unchanged).toBe(true);
      }
      // 起点が無い場合は差分取得の範囲外が存在しないため、範囲外の件数は取得しない
      expect(findOutsideCountQuery()).toBeUndefined();
    });

    it('件数取得の直前の削除で件数が偶然一致しても、差分の範囲外にレコードが残っていれば全件を落とさない', async () => {
      // キャッシュ{1,2}のうち差分に現れたのはレコード2のみで、件数取得の直前にレコード2が削除された。
      // 実際に残っているのは範囲外のレコード1であり、差分{2}を全件とみなすとレコード1が欠落する
      getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('2', '2026-03-01T00:00:00Z')]);
      mockCounts({ total: '1', outside: '1' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      // 従来どおりマージ後の件数不一致(2件 vs 1件)で全件再取得に倒れる
      expect(result.needsFullRefetch).toBe(true);
    });

    it('総件数を取得できなかった場合は、差分を全件として扱わずキャッシュを消去しない', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([]);
      mockCounts({ total: null, outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(true);
      expect(findOutsideCountQuery()).toBeUndefined();
    });

    it('差分の範囲外の件数を取得できなかった場合は、差分を全件として扱わない', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('3', '2026-03-01T00:00:00Z')]);
      mockCounts({ total: '1', outside: null });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(true);
    });

    it('差分の範囲外の件数の取得に失敗しても同期全体は失敗させず、従来の照合に任せる', async () => {
      getAllRecordsWithIdMock.mockResolvedValueOnce([makeRecord('3', '2026-03-01T00:00:00Z')]);
      getRecordsMock.mockImplementation(async ({ query }: { query: string }) => {
        if (query.includes(`${UPDATED_FIELD} < "`)) {
          throw { code: 'GAIA_TM12', message: 'リクエストが多すぎます' };
        }
        return { records: [], totalCount: '1' };
      });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      // 従来どおりマージ後の件数不一致(3件 vs 1件)で全件再取得に倒れる
      expect(result.needsFullRefetch).toBe(true);
    });

    it('差分取得内の同一$idの重複は1件として数え、件数の一致と誤判定しない', async () => {
      // 重複を含めると2件だが、実際の差分はレコード3の1件のみ
      getAllRecordsWithIdMock.mockResolvedValueOnce([
        makeRecord('3', '2026-03-01T00:00:00Z'),
        makeRecord('3', '2026-03-01T00:00:00Z'),
      ]);
      mockCounts({ total: '2', outside: '0' });

      const result = await revalidateCache({
        ...baseParams,
        filterQuery: '',
        cached: buildCached(oldRecords()),
      });

      expect(result.needsFullRefetch).toBe(true);
    });
  });
});

// 全件取得・差分取得は$id順に複数ページを読むため、読み終えたページのレコードが取得中に更新され、
// その後に別のレコードがより新しい時刻で更新されると、最大更新日時が先へ進み前者を取りこぼす。
// 同期開始時点のサーバー上の最大更新日時(基準時刻)を次回の起点にすることで、これを防ぐ
describe('同期開始時点の基準時刻(syncWatermark)', () => {
  const baseParams = {
    srcAppId: '1',
    srcSpaceId: null,
    isSrcAppGuestSpace: false,
    fields: ['$id', UPDATED_FIELD],
    updatedFieldCode: UPDATED_FIELD,
    configHash: 'hash-a',
  };

  const buildCached = (overrides: Partial<CacheEnvelope>): CacheEnvelope => ({
    version: CACHE_ENVELOPE_VERSION,
    savedAt: Date.now(),
    configHash: 'hash-a',
    maxUpdatedTime: '2026-07-01T10:01:00Z',
    updatedFieldCode: UPDATED_FIELD,
    count: 2,
    records: [makeRecord('2', '2026-07-01T10:01:00Z'), makeRecord('1', '2026-07-01T09:00:00Z')],
    ...overrides,
  });

  it('基準時刻があれば、最大更新日時ではなく基準時刻を差分取得の起点にする(取得中の更新を取りこぼさない)', async () => {
    getAllRecordsWithIdMock.mockResolvedValue([]);
    getRecordsMock.mockResolvedValue({ records: [], totalCount: '2' });

    await revalidateCache({
      ...baseParams,
      filterQuery: '',
      cached: buildCached({
        syncWatermark: '2026-07-01T09:59:00Z',
        syncStartedAt: Date.parse('2026-07-01T10:00:00Z'),
      }),
      syncStartedAt: Date.parse('2026-07-01T10:30:00Z'),
    });

    const [{ condition }] = getAllRecordsWithIdMock.mock.calls[0] as [{ condition: string }];
    // 更新日時の付与から確定までのわずかなずれに備え、基準時刻の1分前から取得する
    expect(condition).toBe(`(${UPDATED_FIELD} >= "2026-07-01T09:58:00Z")`);
  });

  it('基準時刻から十分に時間が経っていれば、基準時刻の1分後を起点にする', () => {
    const envelope = {
      maxUpdatedTime: '2026-07-01T10:01:00Z',
      syncWatermark: '2026-07-01T09:59:00Z',
      syncStartedAt: Date.parse('2026-07-01T14:00:00Z'),
    };
    expect(getStrictBoundaryStart(envelope, Date.parse('2026-07-02T00:00:00Z'))).toBe(
      '2026-07-01T10:00:00Z'
    );
  });

  it('同期開始時刻を渡した場合は最新の1件から基準時刻を取得して記録する', async () => {
    getAllRecordsWithIdMock.mockResolvedValue([]);
    getRecordsMock.mockResolvedValue({
      records: [makeRecord('2', '2026-07-01T10:01:00Z')],
      totalCount: '2',
    });

    const result = await revalidateCache({
      ...baseParams,
      filterQuery: 'ステータス = "対応中" order by レコード番号 desc',
      cached: buildCached({}),
      syncStartedAt: Date.parse('2026-07-01T10:30:00Z'),
    });

    const [watermarkParams] = getRecordsMock.mock.calls[0] as [
      { query: string; fields: string[]; totalCount?: boolean },
    ];
    // 元のorder byは取り除いてから付け直す
    expect(watermarkParams.query).toBe(
      `ステータス = "対応中" order by ${UPDATED_FIELD} desc limit 1`
    );
    expect(watermarkParams.fields).toEqual(['$id', UPDATED_FIELD]);
    expect(watermarkParams.totalCount).toBeUndefined();
    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.envelope.syncWatermark).toBe('2026-07-01T10:01:00Z');
    }
  });

  it('基準時刻は差分取得より前に確定させ、件数取得は差分取得と並行して行う', async () => {
    // 基準時刻を並行して取得すると取得中の更新を飛び越え、件数取得を先に済ませると
    // その後の追加で件数が合わず全件再取得に倒れやすくなるため
    let resolveWatermark: (value: unknown) => void = () => undefined;
    getRecordsMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveWatermark = resolve;
          })
      )
      .mockResolvedValueOnce({ records: [], totalCount: '2' });
    getAllRecordsWithIdMock.mockResolvedValue([]);

    const promise = revalidateCache({
      ...baseParams,
      filterQuery: '',
      cached: buildCached({}),
      syncStartedAt: Date.parse('2026-07-01T10:30:00Z'),
    });

    await Promise.resolve();
    // 基準時刻が確定するまでは差分取得も件数取得も始めない
    expect(getAllRecordsWithIdMock).not.toHaveBeenCalled();
    expect(getRecordsMock).toHaveBeenCalledTimes(1);

    resolveWatermark({ records: [] });
    await promise;

    const [, countParams] = getRecordsMock.mock.calls.map(
      (call) => call[0] as { query: string; totalCount?: boolean }
    );
    expect(countParams?.totalCount).toBe(true);
    expect(getAllRecordsWithIdMock).toHaveBeenCalledTimes(1);
  });

  it('同期開始時刻を渡さない呼び出し側(lookup-plus)では、従来どおり基準時刻を取得しない', async () => {
    getAllRecordsWithIdMock.mockResolvedValue([]);
    getRecordsMock.mockResolvedValue({ records: [], totalCount: '2' });

    await revalidateCache({ ...baseParams, filterQuery: '', cached: buildCached({}) });

    expect(getRecordsMock).toHaveBeenCalledTimes(1);
    const [[countParams]] = getRecordsMock.mock.calls as [[{ query: string }]];
    expect(countParams.query).toBe(' limit 1');
  });

  it('同期開始時刻を渡さない呼び出し側(lookup-plus)では基準時刻を記録しない', async () => {
    getAllRecordsWithIdMock.mockResolvedValue([]);
    getRecordsMock.mockResolvedValue({
      records: [makeRecord('2', '2026-07-01T10:01:00Z')],
      totalCount: '2',
    });

    const result = await revalidateCache({
      ...baseParams,
      filterQuery: '',
      cached: buildCached({}),
    });

    expect(result.needsFullRefetch).toBe(false);
    if (!result.needsFullRefetch) {
      expect(result.envelope.syncWatermark).toBeUndefined();
    }
  });

  describe('fetchSyncWatermark', () => {
    it('絞り込み条件に一致するレコードの最新の更新日時を返す', async () => {
      getRecordsMock.mockResolvedValueOnce({ records: [makeRecord('5', '2026-07-01T10:01:00Z')] });

      const watermark = await fetchSyncWatermark({
        app: '1',
        guestSpaceId: undefined,
        filterQuery: 'ステータス = "対応中" order by レコード番号 desc',
        updatedFieldCode: UPDATED_FIELD,
      });

      expect(watermark).toBe('2026-07-01T10:01:00Z');
      const [params] = getRecordsMock.mock.calls[0] as [{ query: string; fields: string[] }];
      expect(params.query).toBe(`ステータス = "対応中" order by ${UPDATED_FIELD} desc limit 1`);
      expect(params.fields).toEqual(['$id', UPDATED_FIELD]);
    });

    it('一致するレコードが無い場合は空文字を返す(次回は時刻条件なしで取得する)', async () => {
      getRecordsMock.mockResolvedValueOnce({ records: [] });

      const watermark = await fetchSyncWatermark({
        app: '1',
        guestSpaceId: undefined,
        filterQuery: '',
        updatedFieldCode: UPDATED_FIELD,
      });

      expect(watermark).toBe('');
      const [params] = getRecordsMock.mock.calls[0] as [{ query: string }];
      expect(params.query).toBe(`order by ${UPDATED_FIELD} desc limit 1`);
    });
  });
});
