import type { LanguageModel } from 'ai';
import {
  type ExternalProviderSettings,
  type ExternalProviderType,
  normalizeExternalProviderSettings,
  OPENROUTER_BASE_URL,
  PROXY_MANAGED_API_KEY,
} from './endpoint';

export { PROXY_MANAGED_API_KEY };

/**
 * 外部 AI プロバイダー設定から AI SDK の言語モデルを作成する。
 *
 * 単一バンドル配布（standalone）を維持するため、全動的 import に `webpackMode: "eager"` を付与する。
 */
export const createExternalLanguageModel = async (
  raw: ExternalProviderSettings,
  fetch: typeof globalThis.fetch
): Promise<LanguageModel> => {
  const apiKey = PROXY_MANAGED_API_KEY;
  const settings = normalizeExternalProviderSettings(raw);

  switch (settings.providerType) {
    case 'openai': {
      const { createOpenAI } = await import(/* webpackMode: "eager" */ '@ai-sdk/openai');
      return createOpenAI({ apiKey, fetch }).responses(settings.model);
    }
    case 'anthropic': {
      const { createAnthropic } = await import(/* webpackMode: "eager" */ '@ai-sdk/anthropic');
      return createAnthropic({ apiKey, fetch })(settings.model);
    }
    case 'google': {
      const { createGoogleGenerativeAI } = await import(
        /* webpackMode: "eager" */ '@ai-sdk/google'
      );
      return createGoogleGenerativeAI({ apiKey, fetch })(settings.model);
    }
    case 'azure-openai': {
      const { createAzure } = await import(/* webpackMode: "eager" */ '@ai-sdk/azure');
      return createAzure({
        apiKey,
        fetch,
        resourceName: settings.azureResourceName,
        apiVersion: settings.azureApiVersion || undefined,
        useDeploymentBasedUrls: true,
      }).chat(settings.azureDeploymentName);
    }
    case 'openrouter':
    case 'custom': {
      const { createOpenAICompatible } = await import(
        /* webpackMode: "eager" */ '@ai-sdk/openai-compatible'
      );
      return createOpenAICompatible({
        name: settings.providerType,
        baseURL: settings.providerType === 'openrouter' ? OPENROUTER_BASE_URL : settings.baseUrl,
        apiKey,
        fetch,
      }).chatModel(settings.model);
    }
  }
};

/**
 * プロバイダーの API 仕様として `application/pdf` の直接ファイルパート送信に対応しているか。
 */
export const supportsNativePdf = (providerType: ExternalProviderType): boolean =>
  providerType === 'openai' || providerType === 'anthropic' || providerType === 'google';
