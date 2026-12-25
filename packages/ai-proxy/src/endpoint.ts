/**
 * 外部 AI プロバイダーの送信先算出・正規化・認証ヘッダー生成を行う純粋関数群。
 *
 * kintone ネイティブ AI の識別子（例: `'kintone'` / `'kintone-ai'`）の分岐は
 * 各アプリ側の薄いラッパーで吸収する。
 */

export const EXTERNAL_PROVIDER_TYPES = [
  'openai',
  'anthropic',
  'google',
  'azure-openai',
  'openrouter',
  'custom',
] as const;

export type ExternalProviderType = (typeof EXTERNAL_PROVIDER_TYPES)[number];

/**
 * 本物の API キーの代わりにプロバイダーへ渡す固定 sentinel 値。
 * kintone proxy 送信直前にこの値を含むヘッダーを取り除き、保存済みの認証ヘッダーで上書きする。
 */
export const PROXY_MANAGED_API_KEY = '__KINTONE_PROXY_MANAGED__';

/** OpenRouter の OpenAI 互換 API ベース URL */
export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export type ExternalProviderSettings = {
  providerType: ExternalProviderType;
  baseUrl: string;
  azureResourceName: string;
  azureDeploymentName: string;
  azureApiVersion: string;
  model: string;
};

export type ProxyEndpoint = Readonly<{
  /** proxy 設定に登録する URL（クエリを含む） */
  url: string;
  origin: string;
  pathname: string;
  search: string;
  method: 'POST';
}>;

export type ExternalEndpointError =
  | 'model-required'
  | 'invalid-model'
  | 'invalid-base-url'
  | 'azure-resource-required'
  | 'azure-deployment-required'
  | 'invalid-azure-api-version';

export type EndpointResult<TError extends string = ExternalEndpointError> =
  | { ok: true; endpoint: ProxyEndpoint }
  | { ok: false; reason: TError };

/** URL パスへそのまま埋め込む識別子（モデル ID・デプロイ名） */
const PATH_SEGMENT = /^[A-Za-z0-9._-]{1,128}$/;
/** `{resource}.openai.azure.com` のホスト名に入る名前 */
const AZURE_RESOURCE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,62})$/;
const AZURE_API_VERSION = /^[A-Za-z0-9.-]{1,32}$/;
/** `@ai-sdk/azure` が API バージョン未指定時に使う既定値 */
const AZURE_DEFAULT_API_VERSION = 'v1';

const toEndpoint = (raw: string): EndpointResult => {
  const url = new URL(raw);
  return {
    ok: true,
    endpoint: {
      url: url.href,
      origin: url.origin,
      pathname: url.pathname,
      search: url.search,
      method: 'POST',
    },
  };
};

/** OpenAI 互換 API のベース URL。`https:` でユーザー情報・クエリ・フラグメントを含まないこと */
export const normalizeExternalBaseUrl = (raw: string): string | null => {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (
    url.protocol !== 'https:' ||
    url.username !== '' ||
    url.password !== '' ||
    url.search !== '' ||
    url.hash !== '' ||
    raw.includes('?') ||
    raw.includes('#')
  ) {
    return null;
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
};

/**
 * 送信先算出とプロバイダー生成で同じ値を使うため、外部プロバイダー設定を正規化する。
 */
export const normalizeExternalProviderSettings = (
  settings: ExternalProviderSettings
): ExternalProviderSettings => ({
  providerType: settings.providerType,
  baseUrl: normalizeExternalBaseUrl(settings.baseUrl) ?? settings.baseUrl.trim(),
  azureResourceName: settings.azureResourceName.trim(),
  azureDeploymentName: settings.azureDeploymentName.trim(),
  azureApiVersion: settings.azureApiVersion.trim(),
  model: settings.model.trim(),
});

export const buildExternalProxyEndpoint = (raw: ExternalProviderSettings): EndpointResult => {
  const settings = normalizeExternalProviderSettings(raw);
  const { model } = settings;

  switch (settings.providerType) {
    case 'openai':
      return model === ''
        ? { ok: false, reason: 'model-required' }
        : toEndpoint('https://api.openai.com/v1/responses');
    case 'anthropic':
      return model === ''
        ? { ok: false, reason: 'model-required' }
        : toEndpoint('https://api.anthropic.com/v1/messages');
    case 'google':
      if (model === '') return { ok: false, reason: 'model-required' };
      if (!PATH_SEGMENT.test(model)) return { ok: false, reason: 'invalid-model' };
      return toEndpoint(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
      );
    case 'azure-openai': {
      const resource = settings.azureResourceName;
      const deployment = settings.azureDeploymentName;
      const apiVersion = settings.azureApiVersion || AZURE_DEFAULT_API_VERSION;
      if (!AZURE_RESOURCE.test(resource)) return { ok: false, reason: 'azure-resource-required' };
      if (!PATH_SEGMENT.test(deployment)) return { ok: false, reason: 'azure-deployment-required' };
      if (!AZURE_API_VERSION.test(apiVersion)) {
        return { ok: false, reason: 'invalid-azure-api-version' };
      }
      return toEndpoint(
        `https://${resource}.openai.azure.com/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`
      );
    }
    case 'openrouter':
      return model === ''
        ? { ok: false, reason: 'model-required' }
        : toEndpoint(`${OPENROUTER_BASE_URL}/chat/completions`);
    case 'custom': {
      const base = normalizeExternalBaseUrl(settings.baseUrl);
      if (base === null) return { ok: false, reason: 'invalid-base-url' };
      return model === ''
        ? { ok: false, reason: 'model-required' }
        : toEndpoint(`${base}/chat/completions`);
    }
  }
};

/** 外部プロバイダー設定の変更で送信先が変わり、API キー再入力が必要か */
export const requiresExternalKeyReentry = (
  registeredProxyEndpoint: string,
  settings: ExternalProviderSettings
): boolean => {
  const result = buildExternalProxyEndpoint(settings);
  return !result.ok || result.endpoint.url !== registeredProxyEndpoint;
};

/**
 * proxy 設定へ保存する認証ヘッダーを生成する。
 * AI SDK が sentinel キーで送るヘッダー名（小文字）と一致させる。
 */
export const buildExternalAuthHeaders = (
  providerType: ExternalProviderType,
  apiKey: string
): Record<string, string> => {
  switch (providerType) {
    case 'anthropic':
      return { 'x-api-key': apiKey };
    case 'google':
      return { 'x-goog-api-key': apiKey };
    case 'azure-openai':
      return { 'api-key': apiKey };
    case 'openai':
    case 'openrouter':
    case 'custom':
      return { authorization: `Bearer ${apiKey}` };
  }
};
