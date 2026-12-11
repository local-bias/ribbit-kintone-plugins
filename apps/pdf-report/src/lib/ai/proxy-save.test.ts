import { describe, expect, it } from 'vitest';
import { planProxySave } from './proxy-save';

describe('planProxySave', () => {
  const baseSettings = {
    providerType: 'openai' as const,
    model: 'gpt-4.1',
    baseUrl: '',
    azureResourceName: '',
    azureDeploymentName: '',
    azureApiVersion: '',
  };

  it('初回登録時にAPIキー未入力なら key-required を返す', () => {
    expect(planProxySave(baseSettings, '', { endpoint: '', keyRegistered: false })).toEqual({
      ok: false,
      reason: 'key-required',
    });
  });

  it('新規APIキー入力で登録計画を作成し、旧送信先があれば解除対象に含める', () => {
    const plan = planProxySave(baseSettings, 'sk-test', {
      endpoint: 'https://api.anthropic.com/v1/messages',
      keyRegistered: true,
    });
    expect(plan).toEqual({
      ok: true,
      register: {
        url: 'https://api.openai.com/v1/responses',
        headers: { authorization: 'Bearer sk-test' },
      },
      unregister: 'https://api.anthropic.com/v1/messages',
      registeredProxyEndpoint: 'https://api.openai.com/v1/responses',
      confirmDestination: true,
    });
  });

  it('kintone-ai 選択時は外部proxy登録を解除する', () => {
    const plan = planProxySave({ ...baseSettings, providerType: 'kintone-ai' }, '', {
      endpoint: 'https://api.openai.com/v1/responses',
      keyRegistered: true,
    });
    expect(plan).toEqual({
      ok: true,
      register: null,
      unregister: 'https://api.openai.com/v1/responses',
      registeredProxyEndpoint: '',
      confirmDestination: false,
    });
  });
});
