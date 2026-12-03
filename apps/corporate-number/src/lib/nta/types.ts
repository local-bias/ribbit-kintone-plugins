export const DEFAULT_CORPORATE_API_BASE_URL = 'https://api.houjin-bangou.nta.go.jp/4/num';
export const DEFAULT_INVOICE_API_BASE_URL = 'https://web-api.invoice-kohyo.nta.go.jp/1/num';

/** 接続テストに使用する公的法人番号（国税庁） */
export const CONNECTION_TEST_CORPORATE_NUMBER = '7000012050002';

/**
 * カスタムベース URL を検証し、クエリを含まない正規化済み HTTPS URL を返す。
 * 空文字が渡された場合は null を返す。
 */
export function normalizeCustomBaseUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`カスタムベース URL の形式が正しくありません: ${trimmed}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`カスタムベース URL には https:// を指定してください: ${trimmed}`);
  }
  if (parsed.search || parsed.hash) {
    throw new Error(`カスタムベース URL にクエリ文字列やフラグメントは指定できません: ${trimmed}`);
  }
  // 末尾スラッシュはパスの意図を損なわない範囲で保持し、正規化済み文字列を返す
  return `${parsed.origin}${parsed.pathname}`;
}

export type FetchLike = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
  }
) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

export type LookupSourceKind = 'corporate' | 'invoice';

export interface CorporateRecord {
  corporateNumber: string;
  process: string;
  correct: string;
  updateDate: string;
  changeDate: string;
  name: string;
  kind: string;
  prefectureName: string;
  cityName: string;
  streetNumber: string;
  prefectureCode: string;
  cityCode: string;
  postCode: string;
  addressOutside: string;
  closeDate: string;
  closeCause: string;
  successorCorporateNumber: string;
  assignmentDate: string;
  latest: string;
  enName: string;
  enPrefectureName: string;
  enCityName: string;
  enAddressOutside: string;
  furigana: string;
  hihyoji: string;
}

export interface InvoiceRecord {
  sequenceNumber: string;
  registratedNumber: string;
  process: string;
  correct: string;
  /** '1': 個人事業者, '2': 法人（人格のない社団等を含む） */
  kind: string;
  country: string;
  latest: string;
  registrationDate: string;
  updateDate: string;
  disposalDate: string;
  expireDate: string;
  address: string;
  addressPrefectureCode: string;
  addressCityCode: string;
  /** 個人事業者が公表申出を行った主たる事務所の所在地等 */
  addressRequest: string;
  addressRequestPrefectureCode: string;
  addressRequestCityCode: string;
  /** 国外事業者の国内事務所の所在地等 */
  addressInside: string;
  addressInsidePrefectureCode: string;
  addressInsideCityCode: string;
  addressOutside: string;
  name: string;
  kana: string;
  tradeName: string;
  popularName: string;
  englishName: string;
  englishAddress: string;
}

export type InvoiceStatusCode =
  | 'valid'
  | 'unregistered'
  | 'scheduled'
  | 'disposed'
  | 'disposalScheduled'
  | 'expired'
  | 'expiryScheduled'
  | 'unknown';

export type CorporationStatusCode = 'active' | 'closed' | 'unknown';

export type EntityTypeCode = 'corporation' | 'individual' | 'unknown';

export interface ResolvedLookupResult {
  /** 入力元種別 */
  inputKind: LookupSourceKind;
  /** 正規化済み入力番号 */
  normalizedInput: string;
  /** 法人番号（13桁、判明した場合） */
  corporateNumber: string;
  /** インボイス登録番号（T+13桁、登録確認または入力から判明した場合） */
  invoiceNumber: string;
  /** 法人番号 API 取得結果（未実行・未該当時は null） */
  corporate: CorporateRecord | null;
  /** インボイス API 取得結果（未実行・未該当時は null） */
  invoice: InvoiceRecord | null;
  /** 法人番号 API を実際に照会したか */
  corporateQueried: boolean;
  /** インボイス API を実際に照会したか */
  invoiceQueried: boolean;
  /** インボイス登録ステータス */
  invoiceStatus: InvoiceStatusCode;
  /** 法人ステータス */
  corporationStatus: CorporationStatusCode;
  /** 人格区分 */
  entityType: EntityTypeCode;
  /** いずれかの API でデータが見つかったか */
  found: boolean;
  /** 照会実行日時（ISO 文字列） */
  checkedAtIso: string;
  /** 部分的なエラーメッセージ（片方の API のみ失敗した場合等） */
  partialErrors: string[];
}

export class NtaApiError extends Error {
  readonly status: number;
  readonly api: 'corporate' | 'invoice';
  readonly code: 'MISSING_APP_ID' | 'UNAUTHORIZED' | 'HTTP_ERROR' | 'PARSE_ERROR' | 'NETWORK_ERROR';

  constructor(params: {
    api: 'corporate' | 'invoice';
    code: NtaApiError['code'];
    status?: number;
    message: string;
  }) {
    super(params.message);
    this.name = 'NtaApiError';
    this.api = params.api;
    this.code = params.code;
    this.status = params.status ?? 0;
  }
}
