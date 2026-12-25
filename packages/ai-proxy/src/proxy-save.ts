import {
  buildExternalAuthHeaders,
  buildExternalProxyEndpoint,
  type ExternalEndpointError,
  type ExternalProviderSettings,
} from './endpoint';

/** kintone に保存済みのプロキシ設定状態 */
export type PersistedProxy = {
  endpoint: string;
  keyRegistered: boolean;
};

export type ProxySavePlan<TError extends string = ExternalEndpointError> =
  | { ok: false; reason: 'key-required' | TError }
  | {
      ok: true;
      register: { url: string; headers: Record<string, string> } | null;
      unregister: string | null;
      registeredProxyEndpoint: string;
      confirmDestination: boolean;
    };

export type ConfirmDestinationMode = 'custom-only' | 'host-change';

const hasAnyExternalAiInput = (settings: ExternalProviderSettings): boolean =>
  (settings.providerType === 'azure-openai'
    ? [settings.azureResourceName, settings.azureDeploymentName, settings.azureApiVersion]
    : settings.providerType === 'custom'
      ? [settings.model, settings.baseUrl]
      : [settings.model]
  ).some((value) => value.trim() !== '');

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};

/**
 * 外部 AI プロバイダー設定保存時の kintone proxy 設定（登録・旧送信先無効化）計画を計算する純粋関数。
 */
export const planExternalProxySave = (
  settings: ExternalProviderSettings,
  apiKey: string,
  persisted: PersistedProxy,
  options?: {
    confirmDestinationMode?: ConfirmDestinationMode;
    hasAnyInput?: (settings: ExternalProviderSettings) => boolean;
    ignoreApiKeyWhenEmpty?: boolean;
  }
): ProxySavePlan => {
  const previous = persisted.endpoint;
  const key = apiKey.trim();
  const hasInput = options?.hasAnyInput
    ? options.hasAnyInput(settings)
    : hasAnyExternalAiInput(settings);
  const shouldClear = options?.ignoreApiKeyWhenEmpty ? !hasInput : !hasInput && !key;

  if (shouldClear) {
    return {
      ok: true,
      register: null,
      unregister: previous === '' ? null : previous,
      registeredProxyEndpoint: '',
      confirmDestination: false,
    };
  }

  const result = buildExternalProxyEndpoint(settings);
  if (!result.ok) {
    return result;
  }

  const { url } = result.endpoint;
  if (key === '') {
    return url === previous && persisted.keyRegistered
      ? {
          ok: true,
          register: null,
          unregister: null,
          registeredProxyEndpoint: url,
          confirmDestination: false,
        }
      : { ok: false, reason: 'key-required' };
  }

  const mode = options?.confirmDestinationMode ?? 'custom-only';
  const hostChanged = hostOf(url) !== hostOf(previous);
  const confirmDestination =
    mode === 'host-change' ? hostChanged : settings.providerType === 'custom' && hostChanged;

  return {
    ok: true,
    register: { url, headers: buildExternalAuthHeaders(settings.providerType, key) },
    unregister: previous !== '' && previous !== url ? previous : null,
    registeredProxyEndpoint: url,
    confirmDestination,
  };
};

const DEFAULT_PROXY_SAVE_TIMEOUT_MS = 30_000;

type KintonePluginProxyConfigApi = {
  plugin?: {
    app?: {
      getProxyConfig?: (
        url: string,
        method: string
      ) => { headers?: Record<string, unknown> } | null;
      setProxyConfig?: (
        url: string,
        method: string,
        headers: Record<string, string>,
        data: Record<string, string>,
        callback: () => void
      ) => void;
    };
  };
};

const getKintoneApi = (): KintonePluginProxyConfigApi | undefined =>
  (globalThis as unknown as { kintone?: KintonePluginProxyConfigApi }).kintone;

/**
 * 送信先に認証ヘッダーが登録済みかどうかを返す（秘密値そのものは保持しない）。
 */
export const isKintoneProxyKeyRegistered = (
  url: string,
  method: 'POST' | 'GET' = 'POST'
): boolean => {
  if (url === '') return false;
  try {
    const saved = getKintoneApi()?.plugin?.app?.getProxyConfig?.(url, method);
    return Object.keys(saved?.headers ?? {}).length > 0;
  } catch {
    return false;
  }
};

/**
 * kintone のプラグインプロキシ設定をタイムアウト付きで更新する。
 */
export const setKintoneProxyConfig = (
  url: string,
  headers: Record<string, string>,
  options?: {
    method?: 'POST' | 'GET';
    data?: Record<string, string>;
    timeoutMs?: number;
    timeoutMessage?: string;
    errorMessage?: string;
  }
): Promise<void> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const method = options?.method ?? 'POST';
    const data = options?.data ?? {};
    const timeoutMs = options?.timeoutMs ?? DEFAULT_PROXY_SAVE_TIMEOUT_MS;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(options?.timeoutMessage ?? 'Proxy configuration update timed out'));
      }
    }, timeoutMs);

    try {
      const setProxyConfig = getKintoneApi()?.plugin?.app?.setProxyConfig;
      if (typeof setProxyConfig !== 'function') {
        throw new Error('kintone.plugin.app.setProxyConfig is unavailable');
      }
      setProxyConfig(url, method, headers, data, () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      });
    } catch (error) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(options?.errorMessage ? new Error(options.errorMessage, { cause: error }) : error);
      }
    }
  });
