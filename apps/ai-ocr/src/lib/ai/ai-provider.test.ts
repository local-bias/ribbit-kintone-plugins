import { describe, expect, it } from 'vitest';
import { buildAuthHeaders, buildProxyEndpoint, requiresKeyReentry } from './endpoint';
import { classifyAiError } from './errors';
import { createKintoneModel, extractUserMessageParts } from './kintone-model';
import { KINTONE_AI_VISION_SUPPORTED, KintoneAiError } from './kintone-settings';
import { supportsNativePdf } from './provider-factory';
import { createRestrictedProxyFetch, ProxyFetchError } from './proxy-fetch';
import { planProxySave } from './proxy-save';

const baseSettings = {
  providerType: 'openai' as const,
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  model: 'gpt-4.1-mini',
  kintoneModel: 'claude-4-6-sonnet-v1',
};

describe('AI endpoint & proxy-save', () => {
  it('各プロバイダーのエンドポイントURLを正しく構築する', () => {
    expect(buildProxyEndpoint(baseSettings)).toMatchObject({
      ok: true,
      endpoint: { url: 'https://api.openai.com/v1/responses', method: 'POST' },
    });
    expect(
      buildProxyEndpoint({ ...baseSettings, providerType: 'anthropic', model: 'claude-sonnet-4-5' })
    ).toMatchObject({
      ok: true,
      endpoint: { url: 'https://api.anthropic.com/v1/messages' },
    });
    expect(
      buildProxyEndpoint({ ...baseSettings, providerType: 'google', model: 'gemini-2.5-flash' })
    ).toMatchObject({
      ok: true,
      endpoint: {
        url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      },
    });
    expect(
      buildProxyEndpoint({
        ...baseSettings,
        providerType: 'azure-openai',
        azureResourceName: 'my-resource',
        azureDeploymentName: 'gpt4o',
        azureApiVersion: '2024-10-21',
      })
    ).toMatchObject({
      ok: true,
      endpoint: {
        url: 'https://my-resource.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-10-21',
      },
    });
    expect(
      buildProxyEndpoint({
        ...baseSettings,
        providerType: 'custom',
        baseUrl: 'https://llm.example.com/v1/',
        model: 'vision-model',
      })
    ).toMatchObject({
      ok: true,
      endpoint: { url: 'https://llm.example.com/v1/chat/completions' },
    });
  });

  it('http やクエリ付きのカスタムURLを拒否する', () => {
    expect(
      buildProxyEndpoint({
        ...baseSettings,
        providerType: 'custom',
        baseUrl: 'http://insecure.example.com/v1',
      })
    ).toEqual({ ok: false, reason: 'invalid-base-url' });
  });

  it('プロバイダーごとの認証ヘッダーを構築する', () => {
    expect(buildAuthHeaders('openai', 'sk-1')).toEqual({ authorization: 'Bearer sk-1' });
    expect(buildAuthHeaders('anthropic', 'ak-1')).toEqual({ 'x-api-key': 'ak-1' });
    expect(buildAuthHeaders('google', 'gk-1')).toEqual({ 'x-goog-api-key': 'gk-1' });
    expect(buildAuthHeaders('azure-openai', 'az-1')).toEqual({ 'api-key': 'az-1' });
    expect(buildAuthHeaders('kintone', 'ignored')).toEqual({});
  });

  it('planProxySave は送信先変更時にキー再入力を要求し、kintone未対応時はブロックする', () => {
    expect(
      planProxySave({ ...baseSettings, providerType: 'kintone' }, '', {
        endpoint: '',
        keyRegistered: false,
      })
    ).toEqual({ ok: false, reason: 'kintone-vision-unsupported' });

    const newKeyPlan = planProxySave(baseSettings, 'sk-secret', {
      endpoint: 'https://api.anthropic.com/v1/messages',
      keyRegistered: true,
    });
    expect(newKeyPlan).toEqual({
      ok: true,
      register: {
        url: 'https://api.openai.com/v1/responses',
        headers: { authorization: 'Bearer sk-secret' },
      },
      unregister: 'https://api.anthropic.com/v1/messages',
      registeredProxyEndpoint: 'https://api.openai.com/v1/responses',
      confirmDestination: false,
    });

    const missingKeyOnChange = planProxySave(baseSettings, '', {
      endpoint: 'https://api.anthropic.com/v1/messages',
      keyRegistered: true,
    });
    expect(missingKeyOnChange).toEqual({ ok: false, reason: 'key-required' });

    expect(requiresKeyReentry('https://api.openai.com/v1/responses', baseSettings)).toBe(false);
    expect(requiresKeyReentry('https://api.anthropic.com/v1/messages', baseSettings)).toBe(true);
  });
});

describe('kintone AI future readiness & proxy fetch guard', () => {
  it('KINTONE_AI_VISION_SUPPORTED が false の間は明確なエラーを返す', async () => {
    expect(KINTONE_AI_VISION_SUPPORTED).toBe(false);
    const model = createKintoneModel('claude-4-6-sonnet-v1');
    await expect(
      model.doGenerate({
        prompt: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }],
      })
    ).rejects.toBeInstanceOf(KintoneAiError);

    expect(classifyAiError(new KintoneAiError('kintone-vision-unsupported'))).toEqual({
      kind: 'kintone-vision-unsupported',
      retryable: false,
      detail: '',
    });
  });

  it('extractUserMessageParts はテキストとバイナリファイルをbase64抽出できる', () => {
    const extracted = extractUserMessageParts([
      { type: 'text', text: 'Read this invoice' },
      {
        type: 'file',
        mediaType: 'image/png',
        data: { type: 'data', data: new Uint8Array([1, 2, 3]) },
      },
    ]);
    expect(extracted.texts).toEqual(['Read this invoice']);
    expect(extracted.files).toEqual([{ mediaType: 'image/png', base64: 'AQID' }]);
  });

  it('supportsNativePdf は OpenAI / Anthropic / Google のみ true', () => {
    expect(supportsNativePdf('openai')).toBe(true);
    expect(supportsNativePdf('anthropic')).toBe(true);
    expect(supportsNativePdf('google')).toBe(true);
    expect(supportsNativePdf('azure-openai')).toBe(false);
    expect(supportsNativePdf('openrouter')).toBe(false);
    expect(supportsNativePdf('custom')).toBe(false);
  });

  it('createRestrictedProxyFetch は未登録URLへの送信を拒否する', async () => {
    const endpointRes = buildProxyEndpoint(baseSettings);
    if (!endpointRes.ok) throw new Error('expected ok');

    const guarded = createRestrictedProxyFetch({
      endpoint: endpointRes.endpoint,
      proxyFetch: async () => new Response('{}', { status: 200 }),
    });

    await expect(
      guarded('https://evil.example.com/v1/responses', { method: 'POST', body: '{}' })
    ).rejects.toBeInstanceOf(ProxyFetchError);
  });
});
