import {
  type EndpointResult as BaseEndpointResult,
  buildExternalAuthHeaders,
  buildExternalProxyEndpoint,
  type ExternalEndpointError,
  type ExternalProviderSettings,
  normalizeExternalProviderSettings,
  OPENROUTER_BASE_URL,
  PROXY_MANAGED_API_KEY,
  type ProxyEndpoint,
} from '@repo/ai-proxy/endpoint';
import type { AiCommonConfig, AiProviderType } from '@/schema/plugin-config';

export { OPENROUTER_BASE_URL, PROXY_MANAGED_API_KEY, type ProxyEndpoint };

export type ProviderSettings = Pick<
  AiCommonConfig,
  | 'providerType'
  | 'baseUrl'
  | 'azureResourceName'
  | 'azureDeploymentName'
  | 'azureApiVersion'
  | 'model'
>;

export type EndpointError = ExternalEndpointError | 'kintone-ai-no-proxy';

export type EndpointResult = BaseEndpointResult<EndpointError>;

export const toExternalSettings = (settings: ProviderSettings): ExternalProviderSettings => {
  if (settings.providerType === 'kintone-ai') {
    throw new Error('kintone-ai provider has no external proxy endpoint');
  }
  return {
    providerType: settings.providerType,
    baseUrl: settings.baseUrl,
    azureResourceName: settings.azureResourceName,
    azureDeploymentName: settings.azureDeploymentName,
    azureApiVersion: settings.azureApiVersion,
    model: settings.model,
  };
};

export const normalizeProviderSettings = (settings: ProviderSettings): ProviderSettings => {
  if (settings.providerType === 'kintone-ai') {
    return {
      providerType: 'kintone-ai',
      baseUrl: settings.baseUrl.trim(),
      azureResourceName: settings.azureResourceName.trim(),
      azureDeploymentName: settings.azureDeploymentName.trim(),
      azureApiVersion: settings.azureApiVersion.trim(),
      model: settings.model.trim(),
    };
  }
  return normalizeExternalProviderSettings(toExternalSettings(settings));
};

export const buildProxyEndpoint = (raw: ProviderSettings): EndpointResult => {
  if (raw.providerType === 'kintone-ai') {
    return { ok: false, reason: 'kintone-ai-no-proxy' };
  }
  return buildExternalProxyEndpoint(toExternalSettings(raw));
};

export const buildAuthHeaders = (
  providerType: Exclude<AiProviderType, 'kintone-ai'>,
  apiKey: string
): Record<string, string> => buildExternalAuthHeaders(providerType, apiKey);
