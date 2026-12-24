/**
 * 連番の書式と振り直しの計算（kintone に依存しない純粋な処理）。
 *
 * 書式に使える記号:
 * - {yyyy} 西暦4桁 / {yy} 西暦下2桁 / {MM} 月2桁 / {dd} 日2桁
 * - {fy} 年度（4桁。開始月より前の月は前年） / {fyy} 年度の下2桁
 * - {seq} 連番（桁数に満たない分は0で埋める）
 * それ以外の文字はそのまま使う。
 */

export type ResetUnit = 'none' | 'year' | 'fiscalYear' | 'month' | 'day';

export type DateParts = { year: number; month: number; day: number };

type TokenName = 'yyyy' | 'yy' | 'MM' | 'dd' | 'fy' | 'fyy' | 'seq';

type Segment = { kind: 'text'; value: string } | { kind: 'token'; name: TokenName };

const TOKEN_PATTERN = /\{(yyyy|yy|MM|dd|fy|fyy|seq)\}/g;

/** 書式を文字と記号に分ける */
export const parseTemplate = (template: string): Segment[] => {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of template.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) {
      segments.push({ kind: 'text', value: template.slice(last, index) });
    }
    segments.push({ kind: 'token', name: match[1] as TokenName });
    last = index + match[0].length;
  }
  if (last < template.length) {
    segments.push({ kind: 'text', value: template.slice(last) });
  }
  return segments;
};

export type TemplateProblem = 'noSeq' | 'multipleSeq';

/** 書式の誤りを調べる。{seq} はちょうど1つ必要 */
export const validateTemplate = (template: string): TemplateProblem | null => {
  const count = parseTemplate(template).filter(
    (segment) => segment.kind === 'token' && segment.name === 'seq'
  ).length;
  if (count === 0) {
    return 'noSeq';
  }
  if (count > 1) {
    return 'multipleSeq';
  }
  return null;
};

/** 年度（開始月より前の月は前年の年度） */
export const fiscalYearOf = (date: DateParts, startMonth: number): number =>
  date.month >= startMonth ? date.year : date.year - 1;

const pad = (value: number, width: number): string => String(value).padStart(width, '0');

const tokenValue = (name: Exclude<TokenName, 'seq'>, date: DateParts, startMonth: number) => {
  switch (name) {
    case 'yyyy':
      return pad(date.year, 4);
    case 'yy':
      return pad(date.year % 100, 2);
    case 'MM':
      return pad(date.month, 2);
    case 'dd':
      return pad(date.day, 2);
    case 'fy':
      return pad(fiscalYearOf(date, startMonth), 4);
    case 'fyy':
      return pad(fiscalYearOf(date, startMonth) % 100, 2);
  }
};

/**
 * その日付の記号が、振り直しの単位の中でいつも同じ値になるか。
 * 同じなら「この期間の番号」を見分ける手がかりに使え、違えば何が来てもよい部分になる。
 */
const isFixedWithinPeriod = (
  name: Exclude<TokenName, 'seq'>,
  reset: ResetUnit,
  fiscalStartMonth: number
): boolean => {
  switch (reset) {
    case 'day':
      return true;
    case 'month':
      return name !== 'dd';
    case 'year':
      return name === 'yyyy' || name === 'yy';
    case 'fiscalYear':
      if (name === 'fy' || name === 'fyy') {
        return true;
      }
      return fiscalStartMonth === 1 && (name === 'yyyy' || name === 'yy');
    default:
      return false;
  }
};

/**
 * 書式に振り直し単位を区別できる日付記号が含まれているか。
 */
export const hasPeriodIdentifier = (rule: Pick<NumberingRule, 'template' | 'reset'>): boolean => {
  if (rule.reset === 'none') {
    return true;
  }
  const tokens = new Set(
    parseTemplate(rule.template)
      .filter((s): s is { kind: 'token'; name: TokenName } => s.kind === 'token')
      .map((s) => s.name)
  );
  const hasCalendarYear = tokens.has('yyyy') || tokens.has('yy');
  const hasFiscalYear = tokens.has('fy') || tokens.has('fyy');
  const hasAnyYear = hasCalendarYear || hasFiscalYear;
  switch (rule.reset) {
    case 'year':
      return hasCalendarYear;
    case 'fiscalYear':
      return hasFiscalYear || (hasCalendarYear && tokens.has('MM'));
    case 'month':
      return hasAnyYear && tokens.has('MM');
    case 'day':
      return hasAnyYear && tokens.has('MM') && tokens.has('dd');
  }
};

const TOKEN_WILDCARD: Record<Exclude<TokenName, 'seq'>, string> = {
  yyyy: '\\d{4}',
  yy: '\\d{2}',
  MM: '\\d{2}',
  dd: '\\d{2}',
  fy: '\\d{4}',
  fyy: '\\d{2}',
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * kintone の `like` 演算子（英数字は単語前方一致、日本語は 2-gram、記号は区切り扱い）で
 * 安全にヒットする検索トークンを固定文字列チャンクから抽出する。
 * `startsAtWordBoundary` が false の場合、先頭が英数字単語の途中の可能性があるため先頭トークンは除外する。
 */
const extractSafeLikeToken = (chunk: string, startsAtWordBoundary: boolean): string => {
  const tokenPattern =
    /[A-Za-z0-9]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]{2,}/gu;
  let best = '';
  for (const match of chunk.matchAll(tokenPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    // 直前が可変数字/英字で、かつチャンク先頭（index === 0）から始まる英数字は単語途中のため使わない
    if (index === 0 && !startsAtWordBoundary && /^[A-Za-z0-9]/.test(token)) {
      continue;
    }
    if (token.length > best.length) {
      best = token;
    }
  }
  return best;
};

export type NumberingRule = {
  template: string;
  /** 連番の最小桁数（足りない分は0で埋める） */
  digits: number;
  reset: ResetUnit;
  /** 年度の開始月（1〜12） */
  fiscalStartMonth: number;
};

/** 番号を作る */
export const formatNumber = (rule: NumberingRule, date: DateParts, seq: number): string =>
  parseTemplate(rule.template)
    .map((segment) => {
      if (segment.kind === 'text') {
        return segment.value;
      }
      if (segment.name === 'seq') {
        return pad(seq, Math.max(1, rule.digits));
      }
      return tokenValue(segment.name, date, rule.fiscalStartMonth);
    })
    .join('');

type FiscalYearCheck = {
  yearGroup: number;
  yearDigits: 2 | 4;
  monthGroup: number;
  targetFiscalYear: number;
  fiscalStartMonth: number;
};

export type PeriodMatcher = {
  /** 同じ期間の番号かを見分け、連番を取り出す正規表現 */
  pattern: RegExp;
  /** pattern 内の {seq} キャプチャグループ番号（1-indexed） */
  seqGroup: number;
  /**
   * `{yyyy}{MM}` 系書式で年度リセット（fiscalYear）を行う際の年度一致チェック。
   * 該当しない書式では null。
   */
  fiscalYearCheck: FiscalYearCheck | null;
  /**
   * kintone の検索（like）に使う、同じ期間の番号に必ず含まれる安全な検索トークン。
   * 空なら絞り込めない（フィールドが空でないものをすべて調べる）。
   */
  likeText: string;
};

/**
 * 基準日と同じ振り直しの期間に属する番号を見分ける仕組みを作る。
 */
export const buildPeriodMatcher = (rule: NumberingRule, date: DateParts): PeriodMatcher => {
  const segments = parseTemplate(rule.template);
  const needsFiscalCheck =
    rule.reset === 'fiscalYear' &&
    rule.fiscalStartMonth > 1 &&
    !segments.some((s) => s.kind === 'token' && (s.name === 'fy' || s.name === 'fyy')) &&
    segments.some((s) => s.kind === 'token' && (s.name === 'yyyy' || s.name === 'yy')) &&
    segments.some((s) => s.kind === 'token' && s.name === 'MM');

  let source = '^';
  let likeText = '';
  let current = '';
  let currentStartsAtBoundary = true;
  let nextGroup = 1;
  let seqGroup = 1;
  let yearGroup: number | null = null;
  let yearDigits: 2 | 4 = 4;
  let monthGroup: number | null = null;

  const flush = (nextStartsAtBoundary: boolean) => {
    const candidate = extractSafeLikeToken(current, currentStartsAtBoundary);
    if (candidate.length > likeText.length) {
      likeText = candidate;
    }
    current = '';
    currentStartsAtBoundary = nextStartsAtBoundary;
  };

  for (const segment of segments) {
    if (segment.kind === 'text') {
      source += escapeRegExp(segment.value);
      current += segment.value;
      continue;
    }
    if (segment.name === 'seq') {
      seqGroup = nextGroup++;
      source += '(\\d+)';
      flush(false);
      continue;
    }
    if (isFixedWithinPeriod(segment.name, rule.reset, rule.fiscalStartMonth)) {
      const value = tokenValue(segment.name, date, rule.fiscalStartMonth);
      source += escapeRegExp(value);
      current += value;
    } else if (
      needsFiscalCheck &&
      yearGroup === null &&
      (segment.name === 'yyyy' || segment.name === 'yy')
    ) {
      yearGroup = nextGroup++;
      yearDigits = segment.name === 'yyyy' ? 4 : 2;
      source += `(${TOKEN_WILDCARD[segment.name]})`;
      flush(false);
    } else if (needsFiscalCheck && monthGroup === null && segment.name === 'MM') {
      monthGroup = nextGroup++;
      source += `(${TOKEN_WILDCARD.MM})`;
      flush(false);
    } else {
      source += TOKEN_WILDCARD[segment.name];
      flush(false);
    }
  }
  flush(true);

  const fiscalYearCheck: FiscalYearCheck | null =
    needsFiscalCheck && yearGroup !== null && monthGroup !== null
      ? {
          yearGroup,
          yearDigits,
          monthGroup,
          targetFiscalYear: fiscalYearOf(date, rule.fiscalStartMonth),
          fiscalStartMonth: rule.fiscalStartMonth,
        }
      : null;

  return {
    pattern: new RegExp(`${source}$`),
    seqGroup,
    fiscalYearCheck,
    likeText,
  };
};

/** 番号から連番を取り出す。同じ期間の番号でなければ null */
export const extractSeq = (matcher: PeriodMatcher, value: string): number | null => {
  const match = matcher.pattern.exec(value);
  const seqRaw = match?.[matcher.seqGroup];
  if (!match || !seqRaw) {
    return null;
  }
  if (matcher.fiscalYearCheck) {
    const { yearGroup, yearDigits, monthGroup, targetFiscalYear, fiscalStartMonth } =
      matcher.fiscalYearCheck;
    const yearVal = Number(match[yearGroup]);
    const monthVal = Number(match[monthGroup]);
    if (monthVal < 1 || monthVal > 12) {
      return null;
    }
    const expectedYear = monthVal >= fiscalStartMonth ? targetFiscalYear : targetFiscalYear + 1;
    const matchesYear =
      yearDigits === 4 ? yearVal === expectedYear : yearVal === expectedYear % 100;
    if (!matchesYear) {
      return null;
    }
  }
  const seq = Number(seqRaw);
  return Number.isSafeInteger(seq) ? seq : null;
};

/** 既にある番号から、次の連番を決める */
export const nextSeq = (matcher: PeriodMatcher, values: readonly string[]): number => {
  let max = 0;
  for (const value of values) {
    const seq = extractSeq(matcher, value);
    if (seq !== null && seq > max) {
      max = seq;
    }
  }
  return max + 1;
};

/**
 * 基準日を取り出す。日付（YYYY-MM-DD）はそのまま、日時（ISO）は指定タイムゾーン（省略時は端末時刻）で日付にする。
 * 読めなければ null。
 */
export const toDateParts = (
  value: string | Date | null | undefined,
  timeZone?: string
): DateParts | null => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (typeof value === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
      return { year: Number(dateOnly[1]), month: Number(dateOnly[2]), day: Number(dateOnly[3]) };
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      if (Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day)) {
        return { year, month, day };
      }
    } catch {
      // 不正なタイムゾーンの場合はローカル時刻にフォールバック
    }
  }
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
};

/** kintone のクエリ文字列の中に入れる値をエスケープする */
export const escapeQueryString = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * 同じ期間の番号の候補を探すクエリの条件部分（order by などは含まない）
 */
export const buildCandidateCondition = (fieldCode: string, matcher: PeriodMatcher): string =>
  matcher.likeText
    ? `${fieldCode} like "${escapeQueryString(matcher.likeText)}"`
    : `${fieldCode} != ""`;

/** 振り直しの期間を表すキー（まとめて採番で期間ごとに分けるため） */
export const periodKey = (reset: ResetUnit, date: DateParts, startMonth: number): string => {
  switch (reset) {
    case 'year':
      return `${date.year}`;
    case 'fiscalYear':
      return `FY${fiscalYearOf(date, startMonth)}`;
    case 'month':
      return `${date.year}-${pad(date.month, 2)}`;
    case 'day':
      return `${date.year}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
    default:
      return 'all';
  }
};

const isTargetFieldErrorKey = (key: string, fieldCode: string): boolean => {
  const escaped = escapeRegExp(fieldCode);
  return new RegExp(
    `^(?:records\\[\\d+\\]\\.)?(?:record\\.${escaped}|record\\[${escaped}\\])\\.value$`
  ).test(key);
};

const isSingleDuplicateError = (error: unknown, fieldCode: string): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  if (code !== 'CB_VA01') {
    return false;
  }
  const errors = (error as { errors?: unknown }).errors;
  if (typeof errors !== 'object' || errors === null) {
    return false;
  }
  const keys = Object.keys(errors);
  if (keys.length === 0) {
    return false;
  }
  return keys.every((key) => isTargetFieldErrorKey(key, fieldCode));
};

/**
 * kintone の保存エラーが対象フィールド単独のバリデーションエラー（CB_VA01）か。
 * 単一レコード更新（PUT /record）および bulkRequest（{ results: [...] }）の両形式に対応する。
 * 重複以外のフィールド制約違反（文字数制限等）と区別するため、呼び出し側で実重複の有無も併せて確認する。
 */
export const isDuplicateError = (error: unknown, fieldCode: string): boolean => {
  if (isSingleDuplicateError(error, fieldCode)) {
    return true;
  }
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const results = (error as { results?: unknown }).results;
  if (!Array.isArray(results)) {
    return false;
  }
  const errorEntries = results.filter(
    (entry) => typeof entry === 'object' && entry !== null && ('code' in entry || 'errors' in entry)
  );
  if (errorEntries.length === 0) {
    return false;
  }
  return errorEntries.every((entry) => isSingleDuplicateError(entry, fieldCode));
};
