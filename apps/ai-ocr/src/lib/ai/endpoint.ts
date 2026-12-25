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
  requiresExternalKeyReentry,
} from '@repo/ai-proxy/endpoint';
import type { PluginCommonConfig } from '@/schema/plugin-config';

export { OPENROUTER_BASE_URL, PROXY_MANAGED_API_KEY, type ProxyEndpoint };

export type ProviderSettings = Pick<
  PluginCommonConfig,
  | 'providerType'
  | 'baseUrl'
  | 'azureResourceName'
  | 'azureDeploymentName'
  | 'azureApiVersion'
  | 'model'
  | 'kintoneModel'
>;

export type EndpointError = 'no-proxy' | ExternalEndpointError;

export type EndpointResult = BaseEndpointResult<EndpointError>;

export const toExternalSettings = (settings: ProviderSettings): ExternalProviderSettings => {
  if (settings.providerType === 'kintone') {
    throw new Error('kintone provider has no external proxy endpoint');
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
  if (settings.providerType === 'kintone') {
    return {
      providerType: 'kintone',
      baseUrl: settings.baseUrl.trim(),
      azureResourceName: settings.azureResourceName.trim(),
      azureDeploymentName: settings.azureDeploymentName.trim(),
      azureApiVersion: settings.azureApiVersion.trim(),
      model: settings.model.trim(),
      kintoneModel: settings.kintoneModel,
    };
  }
  return {
    ...normalizeExternalProviderSettings(toExternalSettings(settings)),
    kintoneModel: settings.kintoneModel,
  };
};

export const buildProxyEndpoint = (raw: ProviderSettings): EndpointResult => {
  if (raw.providerType === 'kintone') {
    return { ok: false, reason: 'no-proxy' };
  }
  return buildExternalProxyEndpoint(toExternalSettings(raw));
};

export const requiresKeyReentry = (
  registeredProxyEndpoint: string,
  settings: ProviderSettings
): boolean => {
  if (settings.providerType === 'kintone') return false;
  return requiresExternalKeyReentry(registeredProxyEndpoint, toExternalSettings(settings));
};

export const buildAuthHeaders = (
  providerType: ProviderSettings['providerType'],
  apiKey: string
): Record<string, string> => {
  if (providerType === 'kintone') return {};
  return buildExternalAuthHeaders(providerType, apiKey);
};
