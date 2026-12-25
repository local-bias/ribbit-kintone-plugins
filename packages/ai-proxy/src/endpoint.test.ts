import { generateText } from 'ai';
import { describe, expect, test } from 'vitest';
import {
  buildExternalAuthHeaders,
  buildExternalProxyEndpoint,
  type ExternalProviderSettings,
  requiresExternalKeyReentry,
} from './endpoint';
import { createExternalLanguageModel, PROXY_MANAGED_API_KEY } from './provider-factory';

const base: ExternalProviderSettings = {
  providerType: 'openai',
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  model: 'model-x',
};

const cases: [string, Partial<ExternalProviderSettings>, string, string][] = [
  ['openai', { providerType: 'openai' }, 'https://api.openai.com/v1/responses', 'authorization'],
  [
    'anthropic',
    { providerType: 'anthropic' },
    'https://api.anthropic.com/v1/messages',
    'x-api-key',
  ],
  [
    'google',
    { providerType: 'google', model: 'gemini-x' },
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent',
    'x-goog-api-key',
  ],
  [
    'azure',
    {
      providerType: 'azure-openai',
      azureResourceName: 'res',
      azureDeploymentName: 'dep',
      azureApiVersion: '2024-10-21',
      model: '',
    },
    'https://res.openai.azure.com/openai/deployments/dep/chat/completions?api-version=2024-10-21',
    'api-key',
  ],
  [
    'azure(既定APIバージョン)',
    {
      providerType: 'azure-openai',
      azureResourceName: 'res',
      azureDeploymentName: 'dep',
      model: '',
    },
    'https://res.openai.azure.com/openai/deployments/dep/chat/completions?api-version=v1',
    'api-key',
  ],
  [
    'openrouter',
    { providerType: 'openrouter', model: 'a/b' },
    'https://openrouter.ai/api/v1/chat/completions',
    'authorization',
  ],
  [
    'custom',
    { providerType: 'custom', baseUrl: 'https://llm.example.com/v1/' },
    'https://llm.example.com/v1/chat/completions',
    'authorization',
  ],
];

const captureRequest = async (settings: ExternalProviderSettings) => {
  let captured: { url: string; method?: string; headers: Headers } | null = null;
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured = { url: String(input), method: init?.method, headers: new Headers(init?.headers) };
    throw new Error('captured');
  }) as typeof globalThis.fetch;
  const model = await createExternalLanguageModel(settings, fetch);
  await generateText({ model, prompt: 'x', maxRetries: 0 }).catch(() => {});
  if (captured === null) throw new Error('no request');
  return captured as { url: string; method?: string; headers: Headers };
};

describe('buildExternalProxyEndpoint と実 SDK 契約テスト', () => {
  test.each(cases)(
    '%s: 算出した URL へ sentinel 認証ヘッダー付きで POST する',
    async (_, overrides, url, header) => {
      const settings = { ...base, ...overrides };
      const result = buildExternalProxyEndpoint(settings);
      expect(result).toMatchObject({ ok: true, endpoint: { url, method: 'POST' } });

      const request = await captureRequest(settings);
      expect(request.url).toBe(url);
      expect(request.method).toBe('POST');
      expect(request.headers.get(header)).toContain(PROXY_MANAGED_API_KEY);

      const saved = buildExternalAuthHeaders(settings.providerType, 'real-key');
      const [name, value] = Object.entries(saved)[0] ?? [];
      expect(name).toBe(header);
      expect(request.headers.get(header)).toBe(value?.replace('real-key', PROXY_MANAGED_API_KEY));
    }
  );
});

describe('buildExternalProxyEndpoint 検証・正規化・再入力判定', () => {
  test('不正なモデル・ベース URL・Azure 値を拒否する', () => {
    expect(buildExternalProxyEndpoint({ ...base, model: ' ' })).toEqual({
      ok: false,
      reason: 'model-required',
    });
    expect(buildExternalProxyEndpoint({ ...base, providerType: 'google', model: '../x' })).toEqual({
      ok: false,
      reason: 'invalid-model',
    });
    expect(
      buildExternalProxyEndpoint({
        ...base,
        providerType: 'azure-openai',
        azureResourceName: 'evil.example.com/x',
        azureDeploymentName: 'dep',
      })
    ).toEqual({ ok: false, reason: 'azure-resource-required' });
    for (const baseUrl of [
      'http://llm.example.com/v1',
      'https://user:pass@llm.example.com/v1',
      'https://llm.example.com/v1?x=1',
      'https://llm.example.com/v1#a',
      'not a url',
    ]) {
      expect(buildExternalProxyEndpoint({ ...base, providerType: 'custom', baseUrl })).toEqual({
        ok: false,
        reason: 'invalid-base-url',
      });
    }
  });

  test('送信先が変わる場合のみ再入力を要求する', () => {
    const google = { ...base, providerType: 'google' as const, model: 'gemini-a' };
    const registered =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-a:generateContent';
    expect(requiresExternalKeyReentry(registered, google)).toBe(false);
    expect(requiresExternalKeyReentry(registered, { ...google, model: 'gemini-b' })).toBe(true);
    expect(
      requiresExternalKeyReentry('https://api.openai.com/v1/responses', {
        ...base,
        model: 'other-model',
      })
    ).toBe(false);
  });
});
