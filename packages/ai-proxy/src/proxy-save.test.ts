import { describe, expect, test } from 'vitest';
import type { ExternalProviderSettings } from './endpoint';
import { planExternalProxySave } from './proxy-save';

const openai: ExternalProviderSettings = {
  providerType: 'openai',
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  model: 'gpt-5',
};

const custom: ExternalProviderSettings = {
  providerType: 'custom',
  baseUrl: 'https://llm.example.com/v1',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  model: 'model-a',
};

describe('planExternalProxySave', () => {
  test('未登録時のキー必須・既存維持・送信先変更時の旧URL解除を正しく計画する', () => {
    expect(planExternalProxySave(openai, '', { endpoint: '', keyRegistered: false })).toEqual({
      ok: false,
      reason: 'key-required',
    });

    expect(
      planExternalProxySave(openai, '', {
        endpoint: 'https://api.openai.com/v1/responses',
        keyRegistered: true,
      })
    ).toEqual({
      ok: true,
      register: null,
      unregister: null,
      registeredProxyEndpoint: 'https://api.openai.com/v1/responses',
      confirmDestination: false,
    });

    expect(
      planExternalProxySave(openai, 'new-key', {
        endpoint: 'https://api.anthropic.com/v1/messages',
        keyRegistered: true,
      })
    ).toEqual({
      ok: true,
      register: {
        url: 'https://api.openai.com/v1/responses',
        headers: { authorization: 'Bearer new-key' },
      },
      unregister: 'https://api.anthropic.com/v1/messages',
      registeredProxyEndpoint: 'https://api.openai.com/v1/responses',
      confirmDestination: false,
    });
  });

  test('confirmDestinationMode で custom-only / host-change を切り替える', () => {
    const customOnly = planExternalProxySave(
      openai,
      'k',
      { endpoint: 'https://api.anthropic.com/v1/messages', keyRegistered: true },
      { confirmDestinationMode: 'custom-only' }
    );
    expect(customOnly.ok && customOnly.confirmDestination).toBe(false);

    const hostChange = planExternalProxySave(
      openai,
      'k',
      { endpoint: 'https://api.anthropic.com/v1/messages', keyRegistered: true },
      { confirmDestinationMode: 'host-change' }
    );
    expect(hostChange.ok && hostChange.confirmDestination).toBe(true);

    const customChanged = planExternalProxySave(
      custom,
      'k',
      { endpoint: 'https://other.example.com/v1/chat/completions', keyRegistered: true },
      { confirmDestinationMode: 'custom-only' }
    );
    expect(customChanged.ok && customChanged.confirmDestination).toBe(true);
  });

  test('空設定では既存プロキシを解除する', () => {
    expect(
      planExternalProxySave({ ...openai, model: ' ' }, '', {
        endpoint: 'https://api.openai.com/v1/responses',
        keyRegistered: true,
      })
    ).toEqual({
      ok: true,
      register: null,
      unregister: 'https://api.openai.com/v1/responses',
      registeredProxyEndpoint: '',
      confirmDestination: false,
    });
  });
});
