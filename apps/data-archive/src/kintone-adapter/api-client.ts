import type { RawKintoneRecord } from '../archive-writer';
import type { AppInspectionResult } from '../relation-engine';
import { parseRetryAfterMs, RetryableHttpError, type RetryOptions, withRetry } from './retry';

export const buildKintoneApiPath = (
  endpoint: string,
  guestSpaceId: string | null | undefined
): string => {
  const cleanEndpoint = endpoint.replace(/^\/+/, '');
  if (guestSpaceId) {
    return `/k/guest/${encodeURIComponent(guestSpaceId)}/v1/${cleanEndpoint}.json`;
  }
  return `/k/v1/${cleanEndpoint}.json`;
};

const isAbortError = (error: unknown, signal?: AbortSignal): boolean =>
  Boolean(signal?.aborted) || (error instanceof DOMException && error.name === 'AbortError');

const rethrowIfAborted = (error: unknown, signal?: AbortSignal): void => {
  if (error instanceof DOMException && error.name === 'AbortError') {
    throw error;
  }
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
};

/**
 * 非冪等な `GET records/cursor` 向けの厳格なリトライ判定。
 * サーバー処理前に拒否されるレート・同時実行制限（HTTP 429）のみを再試行対象とし、
 * 5xx やタイムアウトによるカーソル前進後の静かなレコード欠落を防止する。
 */
const isRateLimitOnlyRetryable = (error: unknown): boolean => {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return false;
  }
  if (error instanceof RetryableHttpError) {
    return error.status === 429;
  }
  if (error && typeof error === 'object') {
    const record = error as { status?: unknown };
    return record.status === 429;
  }
  return false;
};

const callKintoneApi = async <TResponse>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  params: Record<string, unknown>,
  guestSpaceId: string | null | undefined,
  signal?: AbortSignal,
  retryOptions?: Pick<RetryOptions, 'isRetryable' | 'maxRetries'>
): Promise<TResponse> => {
  const path = buildKintoneApiPath(endpoint, guestSpaceId);
  return withRetry(
    async () => {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      return (await kintone.api(path, method, params)) as TResponse;
    },
    { signal, ...retryOptions }
  );
};

const extractErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object') {
    const obj = error as { message?: unknown; code?: unknown };
    if (typeof obj.message === 'string') {
      return typeof obj.code === 'string' ? `[${obj.code}] ${obj.message}` : obj.message;
    }
  }
  return String(error);
};

/**
 * 1 アプリ分のメタデータ・定義・期待件数・管理者権限を検査する。
 * - 必須（app / form/fields）に失敗した場合、または中断（AbortError）時は例外を投げる
 * - 任意定義（layout / views / settings / actions）の取得失敗は警告に記録して続行する
 * - 管理者判定は `GET app/acl` の疎通成否で行う
 */
export const inspectKintoneApp = async (
  appId: string,
  guestSpaceId: string | null,
  signal?: AbortSignal
): Promise<{ result: AppInspectionResult; apiCalls: number }> => {
  let apiCalls = 0;
  const warnings: string[] = [];

  const appInfo = await callKintoneApi<{
    appId: string;
    name: string;
    description?: string;
  }>('app', 'GET', { id: appId }, guestSpaceId, signal);
  apiCalls++;

  const formFields = await callKintoneApi<{
    properties: Record<string, unknown>;
    revision?: string;
  }>('app/form/fields', 'GET', { app: appId }, guestSpaceId, signal);
  apiCalls++;

  let expectedRecordCount: number | null = null;
  try {
    const countRes = await callKintoneApi<{ totalCount?: string | null }>(
      'records',
      'GET',
      { app: appId, query: 'limit 1', fields: ['$id'], totalCount: true },
      guestSpaceId,
      signal
    );
    apiCalls++;
    if (countRes.totalCount !== undefined && countRes.totalCount !== null) {
      const parsed = Number(countRes.totalCount);
      if (Number.isFinite(parsed) && parsed >= 0) {
        expectedRecordCount = parsed;
      }
    }
  } catch (error) {
    rethrowIfAborted(error, signal);
    warnings.push(`期待レコード件数の取得に失敗しました: ${extractErrorMessage(error)}`);
  }

  let isAppAdmin = false;
  try {
    await callKintoneApi('app/acl', 'GET', { app: appId }, guestSpaceId, signal);
    apiCalls++;
    isAppAdmin = true;
  } catch (error) {
    rethrowIfAborted(error, signal);
    apiCalls++;
    isAppAdmin = false;
  }

  let layoutRaw: unknown;
  try {
    layoutRaw = await callKintoneApi(
      'app/form/layout',
      'GET',
      { app: appId },
      guestSpaceId,
      signal
    );
    apiCalls++;
  } catch (error) {
    rethrowIfAborted(error, signal);
    warnings.push(`フォームレイアウトの取得に失敗しました: ${extractErrorMessage(error)}`);
  }

  let viewsRaw: unknown;
  try {
    viewsRaw = await callKintoneApi('app/views', 'GET', { app: appId }, guestSpaceId, signal);
    apiCalls++;
  } catch (error) {
    rethrowIfAborted(error, signal);
    warnings.push(`一覧設定の取得に失敗しました: ${extractErrorMessage(error)}`);
  }

  let appSettingsRaw: unknown;
  try {
    appSettingsRaw = await callKintoneApi(
      'app/settings',
      'GET',
      { app: appId },
      guestSpaceId,
      signal
    );
    apiCalls++;
  } catch (error) {
    rethrowIfAborted(error, signal);
    warnings.push(`アプリ設定の取得に失敗しました: ${extractErrorMessage(error)}`);
  }

  let actionsRaw: { actions?: Record<string, unknown>; revision?: string } | undefined;
  try {
    actionsRaw = await callKintoneApi<{ actions?: Record<string, unknown>; revision?: string }>(
      'app/actions',
      'GET',
      { app: appId },
      guestSpaceId,
      signal
    );
    apiCalls++;
  } catch (error) {
    rethrowIfAborted(error, signal);
    warnings.push(
      `アプリアクション定義を取得できませんでした（管理権限が必要な場合があります）: ${extractErrorMessage(error)}`
    );
  }

  if (isAbortError(null, signal)) {
    throw new DOMException('Aborted', 'AbortError');
  }

  return {
    apiCalls,
    result: {
      sourceAppId: appId,
      guestSpaceId,
      appName: appInfo.name || `アプリ #${appId}`,
      description: appInfo.description,
      isAppAdmin,
      schemaRevision: formFields.revision ?? null,
      expectedRecordCount,
      formFieldsRaw: formFields,
      layoutRaw,
      viewsRaw,
      appSettingsRaw,
      actionsRaw,
      warnings,
    },
  };
};

/**
 * 指定クエリ条件に対する期待レコード件数だけを取得する（起点アプリの絞り込み選択時に使用）。
 */
export const fetchExpectedRecordCount = async (params: {
  appId: string;
  queryCondition: string | null;
  guestSpaceId: string | null;
  signal?: AbortSignal;
}): Promise<number | null> => {
  const query = params.queryCondition ? `${params.queryCondition} limit 1` : 'limit 1';
  const res = await callKintoneApi<{ totalCount?: string | null }>(
    'records',
    'GET',
    { app: params.appId, query, fields: ['$id'], totalCount: true },
    params.guestSpaceId,
    params.signal
  );
  if (res.totalCount !== undefined && res.totalCount !== null) {
    const parsed = Number(res.totalCount);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
};

/**
 * カーソル API を用いて対象レコードを全件取得する。
 * - `GET records/cursor` は非冪等のため、429 のみ再試行し 5xx/タイムアウト時はサイレント欠落を防ぐため明示エラーにする
 * - 途中キャンセルやエラーが発生しても、残存カーソルを必ず DELETE で後処理する
 */
export const fetchAllRecordsWithCursorManaged = async (params: {
  appId: string;
  queryCondition: string | null;
  guestSpaceId: string | null;
  signal?: AbortSignal;
  onProgress?: (fetched: number, total: number | null) => void;
}): Promise<RawKintoneRecord[]> => {
  const createPayload: Record<string, unknown> = {
    app: params.appId,
    size: 500,
  };
  if (params.queryCondition && params.queryCondition.trim().length > 0) {
    createPayload.query = params.queryCondition.trim();
  }

  const cursor = await callKintoneApi<{ id: string; totalCount?: string }>(
    'records/cursor',
    'POST',
    createPayload,
    params.guestSpaceId,
    params.signal
  );

  const cursorId = cursor.id;
  const totalCount =
    cursor.totalCount !== undefined && Number.isFinite(Number(cursor.totalCount))
      ? Number(cursor.totalCount)
      : null;

  const allRecords: RawKintoneRecord[] = [];
  let cursorStillOpen = true;

  try {
    while (true) {
      if (params.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const chunk = await callKintoneApi<{ records: RawKintoneRecord[]; next: boolean }>(
        'records/cursor',
        'GET',
        { id: cursorId },
        params.guestSpaceId,
        params.signal,
        { isRetryable: isRateLimitOnlyRetryable }
      );

      for (const rec of chunk.records) {
        allRecords.push(rec);
      }
      params.onProgress?.(allRecords.length, totalCount);

      if (!chunk.next) {
        cursorStillOpen = false;
        break;
      }
    }
    return allRecords;
  } finally {
    if (cursorStillOpen) {
      try {
        // 中断・エラー時は AbortSignal を外して確実にカーソルを削除する
        await kintone.api(buildKintoneApiPath('records/cursor', params.guestSpaceId), 'DELETE', {
          id: cursorId,
        });
      } catch {
        // ignore cleanup failure
      }
    }
  }
};

/**
 * kintone 添付ファイルを公式ブラウザ実装（GET /k/v1/file.json + X-Requested-With）で取得する。
 * 429 / 5xx は上限付き指数バックオフで再試行する。
 */
export const downloadKintoneAttachment = async (params: {
  fileKey: string;
  guestSpaceId: string | null;
  signal?: AbortSignal;
}): Promise<Uint8Array> => {
  const url = `${buildKintoneApiPath('file', params.guestSpaceId)}?fileKey=${encodeURIComponent(params.fileKey)}`;

  return withRetry(
    async () => {
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
        signal: params.signal,
      });

      if (!response.ok) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'));
        if (response.status === 429 || response.status >= 500) {
          throw new RetryableHttpError(
            `HTTP ${response.status} while downloading file`,
            response.status,
            retryAfterMs
          );
        }
        throw new Error(`HTTP ${response.status} while downloading file`);
      }

      const buffer = await response.arrayBuffer();
      return new Uint8Array(buffer);
    },
    { signal: params.signal }
  );
};

export type AllowedEntityRule = {
  type: 'USER' | 'GROUP' | 'ORGANIZATION';
  code: string;
};

/**
 * ログインユーザーがプラグイン設定の表示許可リストに含まれるか判定する。
 * 許可リストが空の場合は全員許可する。
 * ※ UI 表示制御であり、kintone 自体のアクセス権を強制するものではない。
 */
export const isCurrentUserAllowedByRules = async (
  rules: readonly AllowedEntityRule[]
): Promise<boolean> => {
  const normalizedRules = rules
    .map((r) => ({ type: r.type, code: r.code.trim() }))
    .filter((r) => r.code.length > 0);

  if (normalizedRules.length === 0) {
    return true;
  }
  const loginUser = kintone.getLoginUser();
  if (!loginUser?.code) {
    return false;
  }

  const userCodes = new Set(normalizedRules.filter((r) => r.type === 'USER').map((r) => r.code));
  if (userCodes.has(loginUser.code)) {
    return true;
  }

  const groupCodes = new Set(normalizedRules.filter((r) => r.type === 'GROUP').map((r) => r.code));
  if (groupCodes.size > 0) {
    try {
      const res = (await kintone.api('/v1/user/groups.json', 'GET', {
        code: loginUser.code,
      })) as { groups?: Array<{ code: string }> };
      if (res.groups?.some((g) => groupCodes.has(g.code))) {
        return true;
      }
    } catch {
      // 権限不足等で取得不可の場合はマッチなし扱い
    }
  }

  const orgCodes = new Set(
    normalizedRules.filter((r) => r.type === 'ORGANIZATION').map((r) => r.code)
  );
  if (orgCodes.size > 0) {
    try {
      const res = (await kintone.api('/v1/user/organizations.json', 'GET', {
        code: loginUser.code,
      })) as { organizationTitles?: Array<{ organization?: { code: string } }> };
      if (
        res.organizationTitles?.some(
          (item) => item.organization?.code && orgCodes.has(item.organization.code)
        )
      ) {
        return true;
      }
    } catch {
      // ignore
    }
  }

  return false;
};
