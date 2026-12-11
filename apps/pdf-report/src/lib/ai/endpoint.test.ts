import { describe, expect, it } from 'vitest';
import { buildAuthHeaders, buildProxyEndpoint } from './endpoint';

describe('ai endpoint', () => {
  it('各プロバイダーの送信先URLを正しく計算する', () => {
    expect(
      buildProxyEndpoint({
        providerType: 'openai',
        model: 'gpt-4.1',
        baseUrl: '',
        azureResourceName: '',
        azureDeploymentName: '',
        azureApiVersion: '',
      })
    ).toMatchObject({
      ok: true,
      endpoint: { url: 'https://api.openai.com/v1/responses', method: 'POST' },
    });

    expect(
      buildProxyEndpoint({
        providerType: 'google',
        model: 'gemini-2.5-flash',
        baseUrl: '',
        azureResourceName: '',
        azureDeploymentName: '',
        azureApiVersion: '',
      })
    ).toMatchObject({
      ok: true,
      endpoint: {
        url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      },
    });

    expect(
      buildProxyEndpoint({
        providerType: 'kintone-ai',
        model: '',
        baseUrl: '',
        azureResourceName: '',
        azureDeploymentName: '',
        azureApiVersion: '',
      })
    ).toEqual({ ok: false, reason: 'kintone-ai-no-proxy' });
  });

  it('パストラバーサルや http:// カスタムURLを拒否する', () => {
    expect(
      buildProxyEndpoint({
        providerType: 'google',
        model: '../evil',
        baseUrl: '',
        azureResourceName: '',
        azureDeploymentName: '',
        azureApiVersion: '',
      })
    ).toEqual({ ok: false, reason: 'invalid-model' });

    expect(
      buildProxyEndpoint({
        providerType: 'custom',
        model: 'llama3',
        baseUrl: 'http://insecure.example.com/v1',
        azureResourceName: '',
        azureDeploymentName: '',
        azureApiVersion: '',
      })
    ).toEqual({ ok: false, reason: 'invalid-base-url' });
  });

  it('プロバイダーごとの認証ヘッダーを生成する', () => {
    expect(buildAuthHeaders('openai', 'sk-1')).toEqual({ authorization: 'Bearer sk-1' });
    expect(buildAuthHeaders('anthropic', 'ak-1')).toEqual({ 'x-api-key': 'ak-1' });
    expect(buildAuthHeaders('google', 'gk-1')).toEqual({ 'x-goog-api-key': 'gk-1' });
    expect(buildAuthHeaders('azure-openai', 'az-1')).toEqual({ 'api-key': 'az-1' });
  });
});
