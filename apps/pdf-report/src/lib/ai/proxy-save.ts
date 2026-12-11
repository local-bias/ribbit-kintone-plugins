import {
  buildAuthHeaders,
  buildProxyEndpoint,
  type EndpointError,
  type ProviderSettings,
} from './endpoint';

export type PersistedProxy = {
  endpoint: string;
  keyRegistered: boolean;
};

export type ProxySavePlan =
  | { ok: false; reason: 'key-required' | EndpointError }
  | {
      ok: true;
      register: { url: string; headers: Record<string, string> } | null;
      unregister: string | null;
      registeredProxyEndpoint: string;
      /** APIキーをこれまでと別のホストへ登録しようとしているか */
      confirmDestination: boolean;
    };

const hasAnyAiInput = (settings: ProviderSettings): boolean =>
  [settings.model, settings.baseUrl, settings.azureResourceName, settings.azureDeploymentName].some(
    (value) => value.trim() !== ''
  );

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};

/**
 * 設定保存時の kintone proxy 設定（APIキー登録・旧送信先無効化）の実行計画を計算する純粋関数。
 */
export const planProxySave = (
  settings: ProviderSettings,
  apiKey: string,
  persisted: PersistedProxy
): ProxySavePlan => {
  const previous = persisted.endpoint;
  const key = apiKey.trim();

  // kintone JavaScript AI API 選択時またはAI設定が空のときは外部proxy登録を解除
  if (settings.providerType === 'kintone-ai' || !hasAnyAiInput(settings)) {
    return {
      ok: true,
      register: null,
      unregister: previous === '' ? null : previous,
      registeredProxyEndpoint: '',
      confirmDestination: false,
    };
  }

  const result = buildProxyEndpoint(settings);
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

  return {
    ok: true,
    register: { url, headers: buildAuthHeaders(settings.providerType, key) },
    unregister: previous !== '' && previous !== url ? previous : null,
    registeredProxyEndpoint: url,
    confirmDestination: hostOf(url) !== hostOf(previous),
  };
};
