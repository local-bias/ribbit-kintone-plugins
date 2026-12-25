import {
  type ProxySavePlan as BaseProxySavePlan,
  type PersistedProxy,
  planExternalProxySave,
} from '@repo/ai-proxy';
import { type EndpointError, type ProviderSettings, toExternalSettings } from './endpoint';
import { isKintoneModel, KINTONE_AI_VISION_SUPPORTED } from './kintone-settings';

export type { PersistedProxy };
export type ProxySaveError = 'key-required' | 'kintone-vision-unsupported' | EndpointError;
export type ProxySavePlan = BaseProxySavePlan<ProxySaveError>;

export const planProxySave = (
  settings: ProviderSettings,
  apiKey: string,
  persisted: PersistedProxy
): ProxySavePlan => {
  const previous = persisted.endpoint;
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
  return planExternalProxySave(toExternalSettings(settings), apiKey, persisted, {
    confirmDestinationMode: 'custom-only',
  });
};
