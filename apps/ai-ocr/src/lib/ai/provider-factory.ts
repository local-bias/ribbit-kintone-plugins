import {
  createExternalLanguageModel,
  PROXY_MANAGED_API_KEY,
  supportsNativePdf as supportsExternalNativePdf,
} from '@repo/ai-proxy/provider-factory';
import type { LanguageModel } from 'ai';
import type { ProviderSettings } from './endpoint';

export { PROXY_MANAGED_API_KEY };

export const createLanguageModel = async (
  raw: ProviderSettings,
  fetch: typeof globalThis.fetch | null
): Promise<LanguageModel> => {
  if (raw.providerType === 'kintone') {
    const { createKintoneModel } = await import(/* webpackMode: "eager" */ './kintone-model');
    return createKintoneModel(raw.kintoneModel);
  }
  if (!fetch) throw new Error('Proxy transport required');
  return createExternalLanguageModel(
    {
      providerType: raw.providerType,
      baseUrl: raw.baseUrl,
      azureResourceName: raw.azureResourceName,
      azureDeploymentName: raw.azureDeploymentName,
      azureApiVersion: raw.azureApiVersion,
      model: raw.model,
    },
    fetch
  );
};

export const modelDisplayName = (settings: ProviderSettings): string => {
  if (settings.providerType === 'kintone') return settings.kintoneModel;
  if (settings.providerType === 'azure-openai') return settings.azureDeploymentName.trim();
  return settings.model.trim();
};

export const supportsNativePdf = (providerType: ProviderSettings['providerType']): boolean =>
  providerType === 'kintone' ? false : supportsExternalNativePdf(providerType);
