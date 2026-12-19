import type { LanguageModel } from 'ai';
import {
  normalizeProviderSettings,
  OPENROUTER_BASE_URL,
  PROXY_MANAGED_API_KEY,
  type ProviderSettings,
} from './endpoint';

export { PROXY_MANAGED_API_KEY };

/**
 * プラグイン設定から AI SDK の言語モデルを作成する。
 *
 * `apps/ai-customize` と同様に、APIキーは操作画面へ返さず sentinel 値を渡し、
 * kintone proxy 設定に保存された本物の認証ヘッダーで実行時に上書きする。
 */
export const createLanguageModel = async (
  raw: ProviderSettings,
  fetch: typeof globalThis.fetch | null
): Promise<LanguageModel> => {
  if (raw.providerType === 'kintone') {
    const { createKintoneModel } = await import(/* webpackMode: "eager" */ './kintone-model');
    return createKintoneModel(raw.kintoneModel);
  }
  if (!fetch) throw new Error('Proxy transport required');
  const apiKey = PROXY_MANAGED_API_KEY;
  const settings = normalizeProviderSettings(raw);
  switch (raw.providerType) {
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

export const modelDisplayName = (settings: ProviderSettings): string => {
  if (settings.providerType === 'kintone') return settings.kintoneModel;
  if (settings.providerType === 'azure-openai') return settings.azureDeploymentName.trim();
  return settings.model.trim();
};

/**
 * プロバイダーのAPI仕様として `application/pdf` の直接ファイルパート送信に対応しているか。
 * OpenAI Responses / Anthropic Messages / Google Gemini はネイティブPDF入力に対応している。
 */
export const supportsNativePdf = (providerType: ProviderSettings['providerType']): boolean =>
  providerType === 'openai' || providerType === 'anthropic' || providerType === 'google';
