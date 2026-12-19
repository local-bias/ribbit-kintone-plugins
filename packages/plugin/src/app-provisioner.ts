import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { extractKintoneErrorMessage, getKintoneErrorCode } from '@repo/utils';

export type KintoneApiRequester = <T = unknown>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body: Record<string, unknown>,
  guestSpaceId?: string
) => Promise<T>;

export type ProvisionErrorKind =
  | 'permission'
  | 'space-unavailable'
  | 'conflict'
  | 'deploy-failed'
  | 'timeout'
  | 'unknown';

export type ProvisionError = {
  kind: ProvisionErrorKind;
  detail: string;
  /** 新規作成途中で失敗した場合に作成済みとなったアプリ ID */
  createdAppId?: string;
};

export type ProvisionKintoneAppResult =
  | {
      status: 'ok';
      appId: string;
      spaceId: string;
      fields: kintoneAPI.FieldProperty[];
    }
  | {
      status: 'error';
      error: ProvisionError;
    };

export const DEFAULT_DEPLOY_POLL_INTERVAL_MS = 500;
export const DEFAULT_DEPLOY_POLL_MAX_ATTEMPTS = 60;

export const PERMISSION_ERROR_CODES: ReadonlySet<string> = new Set([
  'CB_NO02',
  'GAIA_NO01',
  'GAIA_AP01',
  'CB_AU01',
]);

export const CONFLICT_ERROR_CODES: ReadonlySet<string> = new Set([
  'GAIA_CO02',
  'GAIA_RE02',
  'CB_CO01',
]);

export const defaultProvisionSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });

export const isConflictProvisionError = (error: unknown): boolean => {
  const code = getKintoneErrorCode(error);
  return code !== undefined && CONFLICT_ERROR_CODES.has(code);
};

export const classifyProvisionError = (error: unknown, createdAppId?: string): ProvisionError => {
  const code = getKintoneErrorCode(error) ?? '';
  const detail = extractKintoneErrorMessage(error, {
    fallback: String(error),
    codeFormat: 'prefix',
    includeFieldErrors: false,
  });
  if (PERMISSION_ERROR_CODES.has(code)) {
    return { kind: 'permission', detail, createdAppId };
  }
  if (CONFLICT_ERROR_CODES.has(code)) {
    return { kind: 'conflict', detail, createdAppId };
  }
  return { kind: 'unknown', detail, createdAppId };
};

type KintoneApiGlobal = {
  api: ((
    url: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    body: Record<string, unknown>
  ) => Promise<unknown>) & {
    url: (path: string, detectGuestSpace?: boolean) => string;
  };
};

/** ブラウザ上の `kintone.api` を使う既定のリクエスターを生成します */
export const createKintoneApiRequester =
  (): KintoneApiRequester => async (path, method, body, guestSpaceId) => {
    if (guestSpaceId !== undefined && guestSpaceId !== '' && !/^\d+$/.test(guestSpaceId)) {
      throw new Error(`Invalid guestSpaceId: ${guestSpaceId}`);
    }
    const kintoneGlobal = (globalThis as unknown as { kintone?: KintoneApiGlobal }).kintone;
    if (!kintoneGlobal?.api) {
      throw new Error('kintone.api is not available');
    }
    const url =
      guestSpaceId !== undefined && guestSpaceId !== ''
        ? `/k/guest/${guestSpaceId}${path.replace(/^\/k/, '')}`
        : kintoneGlobal.api.url(path, false);
    return (await kintoneGlobal.api(url, method, body)) as never;
  };

type DeployStatusResponse = {
  apps: { app: string; status: 'PROCESSING' | 'SUCCESS' | 'FAIL' | 'CANCEL' }[];
};

export const deployAndWait = async (params: {
  request: KintoneApiRequester;
  appId: string;
  revision?: string;
  guestSpaceId?: string;
  sleep?: (ms: number) => Promise<void>;
  maxAttempts?: number;
  pollIntervalMs?: number;
  /** `POST deploy.json` が受理され、サーバー側デプロイ処理が開始された直後に呼ばれる */
  onDeployAccepted?: () => void;
}): Promise<{ ok: true } | { ok: false; kind: 'deploy-failed' | 'timeout'; detail: string }> => {
  const {
    request,
    appId,
    revision,
    guestSpaceId,
    sleep = defaultProvisionSleep,
    maxAttempts = DEFAULT_DEPLOY_POLL_MAX_ATTEMPTS,
    pollIntervalMs = DEFAULT_DEPLOY_POLL_INTERVAL_MS,
    onDeployAccepted,
  } = params;

  await request(
    '/k/v1/preview/app/deploy.json',
    'POST',
    { apps: [revision ? { app: appId, revision } : { app: appId }] },
    guestSpaceId
  );
  onDeployAccepted?.();

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const response = await request<DeployStatusResponse>(
      '/k/v1/preview/app/deploy.json',
      'GET',
      { apps: [appId] },
      guestSpaceId
    );
    const status = response.apps?.[0]?.status;
    if (status === 'SUCCESS') {
      return { ok: true };
    }
    if (status === 'FAIL' || status === 'CANCEL') {
      return { ok: false, kind: 'deploy-failed', detail: status };
    }
    if (attempt + 1 < maxAttempts) {
      await sleep(pollIntervalMs);
    }
  }
  return { ok: false, kind: 'timeout', detail: 'deploy timeout' };
};

export const revertPreviewWithRevision = async (params: {
  request: KintoneApiRequester;
  appId: string;
  revision: string | undefined;
  guestSpaceId?: string;
}): Promise<boolean> => {
  if (!params.revision) {
    return false;
  }
  try {
    await params.request(
      '/k/v1/preview/app/deploy.json',
      'POST',
      { apps: [{ app: params.appId, revision: params.revision }], revert: true },
      params.guestSpaceId
    );
    return true;
  } catch {
    return false;
  }
};

type FormFieldsResponse = {
  properties: Record<string, kintoneAPI.FieldProperty>;
  revision?: string;
};

export const fetchProductionFields = async (
  request: KintoneApiRequester,
  appId: string,
  guestSpaceId?: string
): Promise<kintoneAPI.FieldProperty[]> => {
  const response = await request<FormFieldsResponse>(
    '/k/v1/app/form/fields.json',
    'GET',
    { app: appId },
    guestSpaceId
  );
  return Object.values(response.properties).sort((a, b) => a.label.localeCompare(b.label, 'ja'));
};

/**
 * 新しい kintone アプリを API で自動生成し、指定フィールドを追加して運用環境へ反映します。
 * - `POST preview/app` → `POST preview/app/form/fields` → `POST preview/app/deploy` → ポーリング完了 → 運用フィールド取得
 * - ゲストスペース ID 指定時は `GET space.json` で `defaultThread` を解決してから作成します。
 * - `deploy-failed` やデプロイ開始前エラー時は可能であればリビジョン指定でプレビューを巻き戻し、診断情報を付与します。
 */
export const provisionKintoneApp = async (params: {
  name: string;
  properties: Record<string, unknown>;
  guestSpaceId?: string;
  request?: KintoneApiRequester;
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPollAttempts?: number;
}): Promise<ProvisionKintoneAppResult> => {
  const request = params.request ?? createKintoneApiRequester();
  const sleep = params.sleep ?? defaultProvisionSleep;
  const pollIntervalMs = params.pollIntervalMs ?? DEFAULT_DEPLOY_POLL_INTERVAL_MS;
  const maxAttempts = params.maxPollAttempts ?? DEFAULT_DEPLOY_POLL_MAX_ATTEMPTS;
  const guestSpaceId = params.guestSpaceId || undefined;
  const trimmedName = params.name.trim();
  if (trimmedName === '') {
    return { status: 'error', error: { kind: 'unknown', detail: 'app name is required' } };
  }

  let createdAppId: string | undefined;
  let currentRevision: string | undefined;
  let deployStarted = false;

  try {
    const createBody: Record<string, unknown> = { name: trimmedName };
    if (guestSpaceId !== undefined) {
      let defaultThread: string | undefined;
      try {
        const space = await request<{ defaultThread?: string | number | null }>(
          '/k/v1/space.json',
          'GET',
          { id: guestSpaceId },
          guestSpaceId
        );
        if (space.defaultThread !== undefined && space.defaultThread !== null) {
          const rawThread = String(space.defaultThread);
          if (/^\d+$/.test(rawThread)) {
            defaultThread = rawThread;
          }
        }
      } catch (error) {
        const classified = classifyProvisionError(error);
        return {
          status: 'error',
          error:
            classified.kind === 'permission'
              ? classified
              : { kind: 'space-unavailable', detail: classified.detail },
        };
      }
      if (!defaultThread) {
        return {
          status: 'error',
          error: { kind: 'space-unavailable', detail: 'defaultThread not found' },
        };
      }
      createBody.space = guestSpaceId;
      createBody.thread = defaultThread;
    }

    const created = await request<{ app: string; revision: string }>(
      '/k/v1/preview/app.json',
      'POST',
      createBody,
      guestSpaceId
    );
    const appId = String(created.app);
    if (!/^\d+$/.test(appId)) {
      return {
        status: 'error',
        error: { kind: 'unknown', detail: `Unexpected created app id: ${appId}` },
      };
    }
    createdAppId = appId;
    currentRevision = created.revision;

    const added = await request<{ revision: string }>(
      '/k/v1/preview/app/form/fields.json',
      'POST',
      {
        app: createdAppId,
        properties: params.properties,
      },
      guestSpaceId
    );
    currentRevision = added.revision ?? currentRevision;

    const deployed = await deployAndWait({
      request,
      appId: createdAppId,
      revision: currentRevision,
      guestSpaceId,
      sleep,
      maxAttempts,
      pollIntervalMs,
      onDeployAccepted: () => {
        deployStarted = true;
      },
    });
    if (!deployed.ok) {
      let revertNote = '';
      if (deployed.kind === 'deploy-failed') {
        const reverted = await revertPreviewWithRevision({
          request,
          appId: createdAppId,
          revision: currentRevision,
          guestSpaceId,
        });
        if (!reverted) {
          revertNote = ' (revert skipped or failed; check preview settings manually)';
        }
      }
      return {
        status: 'error',
        error: { kind: deployed.kind, detail: `${deployed.detail}${revertNote}`, createdAppId },
      };
    }

    const fields = await fetchProductionFields(request, createdAppId, guestSpaceId);
    return {
      status: 'ok',
      appId: createdAppId,
      spaceId: guestSpaceId ?? '',
      fields,
    };
  } catch (error) {
    const classified = classifyProvisionError(error, createdAppId);
    if (createdAppId && !deployStarted) {
      if (isConflictProvisionError(error)) {
        return {
          status: 'error',
          error: {
            kind: 'conflict',
            detail: `${classified.detail} (auto-revert skipped due to conflict; check preview settings manually)`,
            createdAppId,
          },
        };
      }
      const reverted = await revertPreviewWithRevision({
        request,
        appId: createdAppId,
        revision: currentRevision,
        guestSpaceId,
      });
      if (!reverted) {
        return {
          status: 'error',
          error: {
            ...classified,
            detail: `${classified.detail} (revert skipped or failed; check preview settings manually)`,
          },
        };
      }
    } else if (createdAppId && deployStarted) {
      return {
        status: 'error',
        error: {
          ...classified,
          detail: `${classified.detail} (deploy already started; check app deploy status manually)`,
        },
      };
    }
    return { status: 'error', error: classified };
  }
};
