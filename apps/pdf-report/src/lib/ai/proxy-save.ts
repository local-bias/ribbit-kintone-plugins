import {
  type ProxySavePlan as BaseProxySavePlan,
  type ExternalProviderSettings,
  type PersistedProxy,
  planExternalProxySave,
} from '@repo/ai-proxy';
import { type EndpointError, type ProviderSettings, toExternalSettings } from './endpoint';

export type { PersistedProxy };
export type ProxySavePlan = BaseProxySavePlan<EndpointError>;

const hasAnyAiInput = (settings: ExternalProviderSettings): boolean =>
  [settings.model, settings.baseUrl, settings.azureResourceName, settings.azureDeploymentName].some(
    (value) => value.trim() !== ''
  );

/**
 * 設定保存時の kintone proxy 設定（APIキー登録・旧送信先無効化）の実行計画を計算する純粋関数。
 */
export const planProxySave = (
  settings: ProviderSettings,
  apiKey: string,
  persisted: PersistedProxy
): ProxySavePlan => {
  const previous = persisted.endpoint;
  if (settings.providerType === 'kintone-ai') {
    return {
      ok: true,
      register: null,
      unregister: previous === '' ? null : previous,
      registeredProxyEndpoint: '',
      confirmDestination: false,
    };
  }

  return planExternalProxySave(toExternalSettings(settings), apiKey, persisted, {
    confirmDestinationMode: 'host-change',
    hasAnyInput: hasAnyAiInput,
    ignoreApiKeyWhenEmpty: true,
  });
};
