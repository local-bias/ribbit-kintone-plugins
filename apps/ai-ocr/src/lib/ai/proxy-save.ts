import type { ProviderSettings } from './endpoint';
import { buildAuthHeaders, buildProxyEndpoint, type EndpointError } from './endpoint';
import { isKintoneModel, KINTONE_AI_VISION_SUPPORTED } from './kintone-settings';

/**
 * 設定を保存するとき、proxy設定(APIキー)へ何をするかを決める(純粋関数)。
 *
 * - 送信先が変わったら、APIキーを入力し直すまで保存させない
 * - 新しい送信先に登録したら、旧送信先の登録は空にして無効にする
 * - AIの設定を空にしたら、登録も消す
 * - kintone AIがまだVision未対応の間は保存をブロックし、将来の有効化時はproxy不要として通す
 */

export type ProxySaveError = 'key-required' | 'kintone-vision-unsupported' | EndpointError;

export type ProxySavePlan =
  | { ok: false; reason: ProxySaveError }
  | {
      ok: true;
      register: { url: string; headers: Record<string, string> } | null;
      unregister: string | null;
      registeredProxyEndpoint: string;
      confirmDestination: boolean;
    };

export type PersistedProxy = {
  endpoint: string;
  keyRegistered: boolean;
};

const hasAnyAiInput = (settings: ProviderSettings): boolean =>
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

export const planProxySave = (
  settings: ProviderSettings,
  apiKey: string,
  persisted: PersistedProxy
): ProxySavePlan => {
  const previous = persisted.endpoint;
  const key = apiKey.trim();

  if (settings.providerType === 'kintone') {
    if (!KINTONE_AI_VISION_SUPPORTED) {
      return { ok: false, reason: 'kintone-vision-unsupported' };
    }
    if (!isKintoneModel(settings.kintoneModel)) {
      return { ok: false, reason: 'invalid-model' };
    }
    return {
      ok: true,
      register: null,
      unregister: previous === '' ? null : previous,
      registeredProxyEndpoint: '',
      confirmDestination: false,
    };
  }

  if (!hasAnyAiInput(settings) && !key) {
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
    confirmDestination: settings.providerType === 'custom' && hostOf(url) !== hostOf(previous),
  };
};
