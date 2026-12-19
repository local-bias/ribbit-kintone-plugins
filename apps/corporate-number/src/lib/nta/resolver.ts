import { extractKintoneErrorMessage } from '@repo/utils';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import { fetchCorporateByNumber } from './corporate-number';
import { evaluateInvoiceStatus, fetchInvoiceByNumber, formatDateYmd } from './invoice';
import { isValidCorporateNumber } from './normalize';
import {
  CONNECTION_TEST_CORPORATE_NUMBER,
  type CorporateRecord,
  type CorporationStatusCode,
  type EntityTypeCode,
  type FetchLike,
  type InvoiceRecord,
  type InvoiceStatusCode,
  type LookupSourceKind,
  type ResolvedLookupResult,
} from './types';

const sessionCache = new Map<string, ResolvedLookupResult>();

export function clearLookupCache(): void {
  sessionCache.clear();
}

export function getEffectiveCorporateApplicationId(common: PluginCommonConfig): string {
  return common.applicationId.trim();
}

export function getEffectiveInvoiceApplicationId(common: PluginCommonConfig): string {
  if (common.useSeparateInvoiceApplicationId) {
    return common.invoiceApplicationId.trim();
  }
  return common.applicationId.trim();
}

function buildCacheKey(params: {
  inputKind: LookupSourceKind;
  normalizedInput: string;
  common: PluginCommonConfig;
  crossLookupInvoice: boolean;
  crossLookupCorporate: boolean;
  referenceDateYmd: string;
}): string {
  return JSON.stringify([
    params.inputKind,
    params.normalizedInput,
    params.common.enableCorporateApi,
    params.common.enableInvoiceApi,
    params.common.customCorporateApiBaseUrl.trim(),
    params.common.customInvoiceApiBaseUrl.trim(),
    getEffectiveCorporateApplicationId(params.common),
    getEffectiveInvoiceApplicationId(params.common),
    params.crossLookupInvoice,
    params.crossLookupCorporate,
    params.referenceDateYmd,
  ]);
}

function formatErrorMessage(error: unknown): string {
  return extractKintoneErrorMessage(error, { fallback: String(error), includeFieldErrors: false });
}

/**
 * 法人番号 Web-API とインボイス Web-API をハイブリッド連携して事業者情報を統合解決する。
 */
export async function resolveNtaLookup(params: {
  inputKind: LookupSourceKind;
  normalizedInput: string;
  digits13: string;
  common: PluginCommonConfig;
  condition: Pick<
    PluginCondition,
    'crossLookupCorporateFromInvoice' | 'crossLookupInvoiceFromCorporate'
  >;
  fetcher: FetchLike;
  now?: Date;
}): Promise<ResolvedLookupResult> {
  const now = params.now ?? new Date();
  const referenceDateYmd = formatDateYmd(now);
  const cacheKey = buildCacheKey({
    inputKind: params.inputKind,
    normalizedInput: params.normalizedInput,
    common: params.common,
    crossLookupInvoice: params.condition.crossLookupInvoiceFromCorporate,
    crossLookupCorporate: params.condition.crossLookupCorporateFromInvoice,
    referenceDateYmd,
  });

  if (params.common.enableCache) {
    const cached = sessionCache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        checkedAtIso: now.toISOString(),
      };
    }
  }

  const corporateAppId = getEffectiveCorporateApplicationId(params.common);
  const invoiceAppId = getEffectiveInvoiceApplicationId(params.common);
  const partialErrors: string[] = [];

  let corporate: CorporateRecord | null = null;
  let invoice: InvoiceRecord | null = null;
  let corporateQueried = false;
  let invoiceQueried = false;
  let invoiceSucceeded = false;

  if (params.inputKind === 'corporate') {
    const shouldQueryCorporate = params.common.enableCorporateApi;
    const shouldQueryInvoice =
      params.common.enableInvoiceApi && params.condition.crossLookupInvoiceFromCorporate;

    const tasks: Promise<void>[] = [];

    if (shouldQueryCorporate) {
      corporateQueried = true;
      tasks.push(
        fetchCorporateByNumber({
          corporateNumber: params.digits13,
          applicationId: corporateAppId,
          customBaseUrl: params.common.customCorporateApiBaseUrl,
          fetcher: params.fetcher,
        })
          .then((res) => {
            corporate = res;
          })
          .catch((err) => {
            partialErrors.push(formatErrorMessage(err));
          })
      );
    }

    if (shouldQueryInvoice) {
      invoiceQueried = true;
      tasks.push(
        fetchInvoiceByNumber({
          invoiceNumber: `T${params.digits13}`,
          applicationId: invoiceAppId,
          customBaseUrl: params.common.customInvoiceApiBaseUrl,
          fetcher: params.fetcher,
        })
          .then((res) => {
            invoice = res;
            invoiceSucceeded = true;
          })
          .catch((err) => {
            partialErrors.push(formatErrorMessage(err));
          })
      );
    }

    await Promise.all(tasks);

    // 実行対象APIすべてがエラーだった場合は先頭エラーをそのまま投げる
    const queriedCount = (corporateQueried ? 1 : 0) + (invoiceQueried ? 1 : 0);
    if (queriedCount > 0 && partialErrors.length >= queriedCount) {
      throw new Error(partialErrors[0]);
    }
  } else {
    // インボイス番号入力時: まずインボイス API を照会し、法人と判定された場合（または未該当かつチェックデジット妥当な場合）に法人番号 API で補完する
    const invoiceNumber = `T${params.digits13}`;
    let invoiceFailed = false;

    if (params.common.enableInvoiceApi) {
      invoiceQueried = true;
      try {
        invoice = await fetchInvoiceByNumber({
          invoiceNumber,
          applicationId: invoiceAppId,
          customBaseUrl: params.common.customInvoiceApiBaseUrl,
          fetcher: params.fetcher,
        });
        invoiceSucceeded = true;
      } catch (err) {
        invoiceFailed = true;
        partialErrors.push(formatErrorMessage(err));
      }
    }

    // 個人事業者（kind === '1'）の場合は法人番号を持たないため法人番号 API は照会しない
    const isConfirmedIndividual = invoice?.kind === '1';
    const shouldQueryCorporate =
      params.common.enableCorporateApi &&
      params.condition.crossLookupCorporateFromInvoice &&
      !isConfirmedIndividual &&
      (invoice?.kind === '2' || isValidCorporateNumber(params.digits13));

    let corporateFailed = false;
    if (shouldQueryCorporate) {
      corporateQueried = true;
      try {
        corporate = await fetchCorporateByNumber({
          corporateNumber: params.digits13,
          applicationId: corporateAppId,
          customBaseUrl: params.common.customCorporateApiBaseUrl,
          fetcher: params.fetcher,
        });
      } catch (err) {
        corporateFailed = true;
        partialErrors.push(formatErrorMessage(err));
      }
    }

    const queriedCount = (corporateQueried ? 1 : 0) + (invoiceQueried ? 1 : 0);
    const failedCount = (corporateFailed ? 1 : 0) + (invoiceFailed ? 1 : 0);
    if (queriedCount > 0 && failedCount >= queriedCount) {
      throw new Error(partialErrors[0]);
    }
  }

  // ステータスと人格区分の決定（インボイスAPIがエラー失敗した場合は誤って「未登録」にせず unknown にする）
  const invoiceStatus: InvoiceStatusCode = invoiceSucceeded
    ? evaluateInvoiceStatus(invoice, referenceDateYmd)
    : 'unknown';

  const corporationStatus: CorporationStatusCode = corporate
    ? corporate.closeDate
      ? 'closed'
      : 'active'
    : 'unknown';

  let entityType: EntityTypeCode = 'unknown';
  if (invoice?.kind === '1') {
    entityType = 'individual';
  } else if (invoice?.kind === '2' || corporate !== null) {
    entityType = 'corporation';
  }

  const resolvedCorporateNumber =
    corporate?.corporateNumber ||
    (entityType === 'corporation'
      ? params.digits13
      : params.inputKind === 'corporate'
        ? params.digits13
        : '');

  const resolvedInvoiceNumber =
    invoice?.registratedNumber || (params.inputKind === 'invoice' ? `T${params.digits13}` : '');

  const result: ResolvedLookupResult = {
    inputKind: params.inputKind,
    normalizedInput: params.normalizedInput,
    corporateNumber: resolvedCorporateNumber,
    invoiceNumber: resolvedInvoiceNumber,
    corporate,
    invoice,
    corporateQueried,
    invoiceQueried,
    invoiceStatus,
    corporationStatus,
    entityType,
    found: corporate !== null || invoice !== null,
    checkedAtIso: now.toISOString(),
    partialErrors,
  };

  // 部分エラーがない正常結果のみキャッシュする
  if (params.common.enableCache && partialErrors.length === 0) {
    sessionCache.set(cacheKey, result);
  }

  return result;
}

export interface ApiConnectionTestResult {
  corporate: {
    tested: boolean;
    ok: boolean;
    message: string;
    sampleName?: string;
  };
  invoice: {
    tested: boolean;
    ok: boolean;
    message: string;
    sampleName?: string;
  };
}

/**
 * 設定画面の「接続テスト」ボタン用: 公的法人番号（国税庁）で有効化された各 API の疎通・認証を検証する。
 */
export async function testNtaApiConnections(params: {
  common: PluginCommonConfig;
  fetcher: FetchLike;
}): Promise<ApiConnectionTestResult> {
  const corporateAppId = getEffectiveCorporateApplicationId(params.common);
  const invoiceAppId = getEffectiveInvoiceApplicationId(params.common);

  const result: ApiConnectionTestResult = {
    corporate: {
      tested: false,
      ok: true,
      message: '無効化されているためスキップしました',
    },
    invoice: {
      tested: false,
      ok: true,
      message: '無効化されているためスキップしました',
    },
  };

  if (params.common.enableCorporateApi) {
    result.corporate.tested = true;
    try {
      const corp = await fetchCorporateByNumber({
        corporateNumber: CONNECTION_TEST_CORPORATE_NUMBER,
        applicationId: corporateAppId,
        customBaseUrl: params.common.customCorporateApiBaseUrl,
        fetcher: params.fetcher,
      });
      if (corp) {
        result.corporate.ok = true;
        result.corporate.sampleName = corp.name;
        result.corporate.message = `接続成功（確認対象: ${corp.name}）`;
      } else {
        result.corporate.ok = false;
        result.corporate.message = '応答は正常でしたが確認用法人番号のデータが取得できませんでした';
      }
    } catch (error) {
      result.corporate.ok = false;
      result.corporate.message = formatErrorMessage(error);
    }
  }

  if (params.common.enableInvoiceApi) {
    result.invoice.tested = true;
    try {
      // 国税庁の番号（インボイス未登録の可能性があるため HTTP 200 & JSON パース成功で疎通OKとみなす）
      const inv = await fetchInvoiceByNumber({
        invoiceNumber: `T${CONNECTION_TEST_CORPORATE_NUMBER}`,
        applicationId: invoiceAppId,
        customBaseUrl: params.common.customInvoiceApiBaseUrl,
        fetcher: params.fetcher,
      });
      result.invoice.ok = true;
      result.invoice.sampleName = inv?.name;
      result.invoice.message = inv?.name
        ? `接続成功（確認対象: ${inv.name}）`
        : '接続成功（認証・応答形式ともに正常です）';
    } catch (error) {
      result.invoice.ok = false;
      result.invoice.message = formatErrorMessage(error);
    }
  }

  return result;
}
