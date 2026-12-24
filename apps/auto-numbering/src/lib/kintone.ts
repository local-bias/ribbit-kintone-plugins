import {
  getAllRecords,
  getFormFields,
  getRecords,
  type kintoneAPI,
  updateAllRecords,
  updateRecord,
} from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID } from './global';
import { t } from './i18n';
import {
  buildCandidateCondition,
  buildPeriodMatcher,
  type DateParts,
  escapeQueryString,
  formatNumber,
  isDuplicateError,
  type NumberingRule,
  nextSeq,
  type PeriodMatcher,
  periodKey,
  toDateParts,
} from './numbering';

/** 番号の重複で保存し直す回数の上限 */
const MAX_ATTEMPTS = 8;
/** 速い見積もりで調べる件数（上限に達した場合は全件取得へフォールバック） */
const QUICK_LIMIT = 500;

const getUserTimeZone = (): string | undefined => {
  try {
    return typeof kintone !== 'undefined' ? kintone.getLoginUser?.()?.timezone : undefined;
  } catch {
    return undefined;
  }
};

const fieldValues = (records: kintoneAPI.RecordData[], fieldCode: string): string[] =>
  records.map((record) => String(record[fieldCode]?.value ?? ''));

/**
 * 同じ期間の番号を集める。
 * quick: 新しいレコード順と番号の降順でそれぞれ一部だけ調べる（上限に達した場合は全件取得へフォールバック）。
 * full: 番号が入っているレコードをすべて調べる（重複が起きたときの調べ直し・一括採番用）。
 * kintone の like は文字の区切り方によって取りこぼすことがあるため、full では like を使わない。
 */
const collectPeriodValues = async (params: {
  app: string;
  fieldCode: string;
  matcher: PeriodMatcher;
  full: boolean;
}): Promise<string[]> => {
  const { app, fieldCode, matcher, full } = params;
  const fetchAll = async (): Promise<string[]> => {
    const records = await getAllRecords({
      app,
      query: `${fieldCode} != ""`,
      fields: [fieldCode],
      guestSpaceId: GUEST_SPACE_ID,
    });
    return fieldValues(records, fieldCode);
  };

  if (full) {
    return fetchAll();
  }
  const condition = buildCandidateCondition(fieldCode, matcher);
  const [byId, byValue] = await Promise.all(
    [`order by $id desc`, `order by ${fieldCode} desc`].map((order) =>
      getRecords({
        app,
        query: `${condition} ${order} limit ${QUICK_LIMIT}`,
        fields: [fieldCode],
        guestSpaceId: GUEST_SPACE_ID,
      })
    )
  );
  const byIdRecords = byId?.records ?? [];
  const byValueRecords = byValue?.records ?? [];
  if (byIdRecords.length >= QUICK_LIMIT || byValueRecords.length >= QUICK_LIMIT) {
    return fetchAll();
  }
  return [...fieldValues(byIdRecords, fieldCode), ...fieldValues(byValueRecords, fieldCode)];
};

/**
 * 同じ番号を持つ他レコードがあるか。
 * - onlyEarlier = true: 新規作成の同時保存における対称性破壊用（$id < recordId）
 * - onlyEarlier = false: 編集保存時・CB_VA01 実重複判定用（$id != recordId）
 */
const hasDuplicateRecord = async (params: {
  app: string;
  fieldCode: string;
  value: string;
  recordId: string;
  onlyEarlier: boolean;
}): Promise<boolean> => {
  const idCondition = params.onlyEarlier ? `$id < ${params.recordId}` : `$id != ${params.recordId}`;
  const res = await getRecords({
    app: params.app,
    query: `${params.fieldCode} = "${escapeQueryString(params.value)}" and ${idCondition} limit 1`,
    fields: ['$id'],
    guestSpaceId: GUEST_SPACE_ID,
  });
  return res.records.length > 0;
};

/**
 * 1件のレコードに番号を付ける。
 *
 * 重ならないための仕組み:
 * 1. 同じ期間の番号のうち最大のものの次を付ける
 * 2. 「値の重複を禁止する」で保存を断られ、実際に重複が存在する場合は全件を調べ直して付け直す
 * 3. 保存できても、同じ番号の他レコードがあれば付け直す（重複禁止がない場合の備え）
 */
export const assignNumber = async (params: {
  app: string;
  recordId: string;
  fieldCode: string;
  rule: NumberingRule;
  date: DateParts;
  isEdit?: boolean;
}): Promise<string> => {
  const { app, recordId, fieldCode, rule, date, isEdit = false } = params;
  const matcher = buildPeriodMatcher(rule, date);
  let full = false;
  let floor = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const values = await collectPeriodValues({ app, fieldCode, matcher, full });
    const seq = Math.max(nextSeq(matcher, values), floor + 1);
    const value = formatNumber(rule, date, seq);
    try {
      await updateRecord({
        app,
        id: recordId,
        record: { [fieldCode]: { value } },
        guestSpaceId: GUEST_SPACE_ID,
      });
    } catch (error) {
      if (
        isDuplicateError(error, fieldCode) &&
        (await hasDuplicateRecord({ app, fieldCode, value, recordId, onlyEarlier: false }))
      ) {
        full = true;
        floor = seq;
        continue;
      }
      throw error;
    }
    if (await hasDuplicateRecord({ app, fieldCode, value, recordId, onlyEarlier: !isEdit })) {
      full = true;
      floor = seq;
      continue;
    }
    return value;
  }
  throw new Error(t('desktop.error.duplicateRetryExhausted'));
};

/** レコードの基準日（設定がなければ今日） */
export const resolveBaseDate = (
  record: Record<string, { value?: unknown } | undefined>,
  baseDateFieldCode: string,
  now: Date,
  timeZone = getUserTimeZone()
): DateParts => {
  if (baseDateFieldCode) {
    const parts = toDateParts(record[baseDateFieldCode]?.value as string | undefined, timeZone);
    if (parts) {
      return parts;
    }
  }
  return toDateParts(now, timeZone) as DateParts;
};

export type BulkTarget = { id: string; date: DateParts };

export type BulkPlan = { id: string; value: string }[];

/**
 * 番号のないレコードを、基準日の古い順（同じ日はレコードIDの順）に並べ、期間ごとに続きの番号を決める。
 */
export const planBulkNumbers = (params: {
  rule: NumberingRule;
  targets: BulkTarget[];
  /** 期間ごとに、既にある番号の次の連番を返す */
  startSeqOf: (date: DateParts) => number;
}): BulkPlan => {
  const { rule, targets, startSeqOf } = params;
  const sorted = [...targets].sort((a, b) => {
    const da = a.date.year * 10000 + a.date.month * 100 + a.date.day;
    const db = b.date.year * 10000 + b.date.month * 100 + b.date.day;
    return da !== db ? da - db : Number(a.id) - Number(b.id);
  });
  const nextByPeriod = new Map<string, number>();
  return sorted.map((target) => {
    const key = periodKey(rule.reset, target.date, rule.fiscalStartMonth);
    const seq = nextByPeriod.get(key) ?? startSeqOf(target.date);
    nextByPeriod.set(key, seq + 1);
    return { id: target.id, value: formatNumber(rule, target.date, seq) };
  });
};

/**
 * 一覧の絞り込みに合い、番号がまだないレコードを集め、それぞれの基準日を決める。
 * dateFieldCode は基準日のフィールド（設定がなければ作成日時のフィールド）。
 */
export const fetchUnnumbered = async (params: {
  app: string;
  fieldCode: string;
  dateFieldCode: string;
  viewCondition: string;
}): Promise<BulkTarget[]> => {
  const { app, fieldCode, dateFieldCode, viewCondition } = params;
  const empty = `${fieldCode} = ""`;
  const query = viewCondition.trim() ? `(${viewCondition}) and ${empty}` : empty;
  const records = await getAllRecords({
    app,
    query,
    fields: ['$id', ...(dateFieldCode ? [dateFieldCode] : [])],
    guestSpaceId: GUEST_SPACE_ID,
  });
  const now = new Date();
  const timeZone = getUserTimeZone();
  return records.map((record) => ({
    id: String(record.$id?.value ?? ''),
    date: resolveBaseDate(record, dateFieldCode, now, timeZone),
  }));
};

/** 作成日時のフィールドコードを探す（基準日の設定がないときのまとめて採番用） */
export const findCreatedTimeFieldCode = async (app: string): Promise<string> => {
  const { properties } = await getFormFields({ app, guestSpaceId: GUEST_SPACE_ID });
  const created = Object.values(properties).find((property) => property.type === 'CREATED_TIME');
  return created?.code ?? '';
};

/**
 * まとめて採番の計画を立てる。期間ごとに既にある番号を全件調べ、その続きから付ける。
 */
export const prepareBulkNumbering = async (params: {
  app: string;
  fieldCode: string;
  rule: NumberingRule;
  targets: BulkTarget[];
}): Promise<BulkPlan> => {
  const { app, fieldCode, rule, targets } = params;
  const starts = new Map<string, number>();
  let existing: string[] | null = null;
  for (const target of targets) {
    const key = periodKey(rule.reset, target.date, rule.fiscalStartMonth);
    if (starts.has(key)) {
      continue;
    }
    // 番号が入っているレコードは一度だけ全件取得し、期間ごとに数え分ける
    existing ??= await collectPeriodValues({
      app,
      fieldCode,
      matcher: buildPeriodMatcher(rule, target.date),
      full: true,
    });
    starts.set(key, nextSeq(buildPeriodMatcher(rule, target.date), existing));
  }
  return planBulkNumbers({
    rule,
    targets,
    startSeqOf: (date) => starts.get(periodKey(rule.reset, date, rule.fiscalStartMonth)) ?? 1,
  });
};

/** updateAllRecords (bulkRequest) の 1 サブリクエストあたり件数 */
const RECORDS_PER_CHUNK = 100;

/** 計画どおりに番号を書き込む */
export const executeBulkPlan = async (params: {
  app: string;
  fieldCode: string;
  plan: BulkPlan;
  onProgress?: (done: number, total: number) => void;
}): Promise<void> => {
  await updateAllRecords({
    app: params.app,
    records: params.plan.map((item) => ({
      id: item.id,
      record: { [params.fieldCode]: { value: item.value } },
    })),
    guestSpaceId: GUEST_SPACE_ID,
    onProgress: ({ done }) =>
      params.onProgress?.(
        Math.min(done * RECORDS_PER_CHUNK, params.plan.length),
        params.plan.length
      ),
  });
};
