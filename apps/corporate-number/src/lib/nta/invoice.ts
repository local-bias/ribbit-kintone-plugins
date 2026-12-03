import { z } from 'zod';
import {
  DEFAULT_INVOICE_API_BASE_URL,
  type FetchLike,
  type InvoiceRecord,
  type InvoiceStatusCode,
  NtaApiError,
  normalizeCustomBaseUrl,
} from './types';

const optionalString = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((v) => (v === null || v === undefined ? '' : String(v).trim()));

const InvoiceAnnouncementSchema = z
  .object({
    sequenceNumber: optionalString,
    registratedNumber: optionalString,
    process: optionalString,
    correct: optionalString,
    kind: optionalString,
    country: optionalString,
    latest: optionalString,
    registrationDate: optionalString,
    updateDate: optionalString,
    disposalDate: optionalString,
    expireDate: optionalString,
    address: optionalString,
    addressPrefectureCode: optionalString,
    addressCityCode: optionalString,
    addressRequest: optionalString,
    addressRequestPrefectureCode: optionalString,
    addressRequestCityCode: optionalString,
    addressInside: optionalString,
    addressInsidePrefectureCode: optionalString,
    addressInsideCityCode: optionalString,
    addressOutside: optionalString,
    name: optionalString,
    kana: optionalString,
    tradeName: optionalString,
    popularName: optionalString,
    englishName: optionalString,
    englishAddress: optionalString,
  })
  .passthrough();

const InvoiceApiResponseSchema = z
  .object({
    lastUpdateDate: optionalString,
    count: optionalString,
    announcement: z.array(InvoiceAnnouncementSchema).optional(),
  })
  .passthrough();

const jstDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * 国税庁 適格請求書発行事業者公表システム Web-API (Ver.1) の JSON レスポンスをパースする。
 */
export function parseInvoiceJson(jsonText: string): InvoiceRecord[] {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new NtaApiError({
      api: 'invoice',
      code: 'PARSE_ERROR',
      message: 'インボイス Web-API の JSON 応答を解析できませんでした。',
    });
  }

  const parsed = InvoiceApiResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new NtaApiError({
      api: 'invoice',
      code: 'PARSE_ERROR',
      message: 'インボイス Web-API の応答形式が想定と異なります。',
    });
  }

  return parsed.data.announcement ?? [];
}

/**
 * 日本時間（Asia/Tokyo）基準の YYYY-MM-DD を取得する。
 * 国税庁の公表日付は JST 基準のため、クライアントのタイムゾーンに依存しない判定を保証する。
 */
export function formatDateYmd(date: Date): string {
  return jstDateFormatter.format(date);
}

/**
 * インボイス公表情報と基準日（YYYY-MM-DD / JST）から、現在の登録有効性ステータスを判定する。
 */
export function evaluateInvoiceStatus(
  record: InvoiceRecord | null,
  referenceDateYmd: string
): InvoiceStatusCode {
  if (!record) {
    return 'unregistered';
  }

  // 登録取消日の判定（取消日が設定されている場合は最優先で判定）
  if (record.disposalDate) {
    return record.disposalDate <= referenceDateYmd ? 'disposed' : 'disposalScheduled';
  }

  // 登録失効日の判定
  if (record.expireDate) {
    return record.expireDate <= referenceDateYmd ? 'expired' : 'expiryScheduled';
  }

  // 日付が空でも処理区分が取消(04)・削除(99)・失効(03)の場合のフォールバック
  if (record.process === '04' || record.process === '99') {
    return 'disposed';
  }
  if (record.process === '03') {
    return 'expired';
  }

  // 登録開始日が未来日の場合は「登録予定」
  if (record.registrationDate && record.registrationDate > referenceDateYmd) {
    return 'scheduled';
  }

  return 'valid';
}

export function buildInvoiceApiUrl(params: {
  baseUrl?: string;
  applicationId: string;
  invoiceNumber: string;
}): string {
  const customBase = params.baseUrl ? normalizeCustomBaseUrl(params.baseUrl) : null;
  const base = customBase ?? DEFAULT_INVOICE_API_BASE_URL;
  const query = new URLSearchParams();
  if (params.applicationId.trim()) {
    query.set('id', params.applicationId.trim());
  }
  query.set('number', params.invoiceNumber);
  query.set('type', '21');
  query.set('history', '0');
  return `${base}?${query.toString()}`;
}

/**
 * 国税庁 適格請求書発行事業者公表システム Web-API (Ver.1) を呼び出し、該当する最新の公表情報を返す。
 */
export async function fetchInvoiceByNumber(params: {
  invoiceNumber: string;
  applicationId: string;
  customBaseUrl?: string;
  fetcher: FetchLike;
}): Promise<InvoiceRecord | null> {
  const isCustomEndpoint = Boolean(params.customBaseUrl?.trim());
  if (!isCustomEndpoint && !params.applicationId.trim()) {
    throw new NtaApiError({
      api: 'invoice',
      code: 'MISSING_APP_ID',
      message:
        '国税庁アプリケーションIDが設定されていません。プラグイン設定画面で入力してください。',
    });
  }

  const url = buildInvoiceApiUrl({
    baseUrl: params.customBaseUrl,
    applicationId: params.applicationId,
    invoiceNumber: params.invoiceNumber,
  });

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await params.fetcher(url, { method: 'GET' });
  } catch (error) {
    throw new NtaApiError({
      api: 'invoice',
      code: 'NETWORK_ERROR',
      message: `インボイス Web-API への接続に失敗しました: ${error instanceof Error ? error.message : String(error)}`,
    });
  }

  const bodyText = await response.text();

  // 国税庁インボイス Web-API では未登録（0件）は HTTP 200 ({"count":"0","announcement":[]}) で返る。
  // HTTP 400 / 401 / 403 / 404 はアプリケーションID無効・権限不足またはエンドポイントURL誤りとしてエラー扱いする。
  if (
    response.status === 400 ||
    response.status === 401 ||
    response.status === 403 ||
    response.status === 404
  ) {
    throw new NtaApiError({
      api: 'invoice',
      code: 'UNAUTHORIZED',
      status: response.status,
      message: `インボイス Web-API の認証またはリクエストに失敗しました (HTTP ${response.status})。アプリケーションIDにインボイスWeb-APIの利用権限があるか、エンドポイントURLを確認してください。`,
    });
  }

  if (!response.ok) {
    throw new NtaApiError({
      api: 'invoice',
      code: 'HTTP_ERROR',
      status: response.status,
      message: `インボイス Web-API からエラーが返されました (HTTP ${response.status})。`,
    });
  }

  const records = parseInvoiceJson(bodyText);
  if (records.length === 0) {
    return null;
  }
  return records.find((r) => r.latest === '1') ?? records[0] ?? null;
}
