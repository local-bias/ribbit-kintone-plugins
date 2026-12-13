import { afterEach, expect, test, vi } from 'vitest';
import { createTestCommonConfig } from '@/test/fixtures';
import { checkAiConnection } from './connection';

const endpoint = 'https://llm.example.com/v1/chat/completions';
const common = createTestCommonConfig({
  providerType: 'custom',
  baseUrl: 'https://llm.example.com/v1',
  model: 'test',
  registeredProxyEndpoint: endpoint,
  additionalSystemPrompt: 'do not send',
});
const setup = (calls = true, status = 200) => {
  const response = JSON.stringify({
    id: 'test',
    model: 'test',
    created: 1,
    choices: [
      {
        index: 0,
        finish_reason: calls ? 'tool_calls' : 'stop',
        message: {
          role: 'assistant',
          content: calls ? null : 'hello',
          ...(calls
            ? {
                tool_calls: [
                  {
                    id: 'a',
                    type: 'function',
                    function: { name: 'ping', arguments: '{"value":"ok"}' },
                  },
                ],
              }
            : {}),
        },
      },
    ],
  });
  const proxy = vi.fn(async () => [response, status, { 'content-type': 'application/json' }]);
  const stored = vi.fn(async () => [response, status, { 'content-type': 'application/json' }]);
  vi.stubGlobal('kintone', { proxy, plugin: { app: { proxy: stored } } });
  return { proxy, stored };
};
afterEach(() => {
  vi.unstubAllGlobals();
});
test('入力したキーは通常proxyの認証ヘッダーだけに載せ、実SDKで型付きの呼び出しを検証する', async () => {
  const { proxy, stored } = setup();
  expect(await checkAiConnection(common, { apiKey: 'test-key' })).toBe('success');
  expect(proxy).toHaveBeenCalledTimes(1);
  expect(proxy).toHaveBeenCalledWith(
    endpoint,
    'POST',
    expect.objectContaining({ authorization: 'Bearer test-key' }),
    expect.not.stringMatching(/test-key|do not send/)
  );
  expect(stored).not.toHaveBeenCalled();
});
test('操作画面は保存先と一致するプラグインproxyだけを使い、通常応答では成功にしない', async () => {
  const { stored } = setup(false);
  expect(
    await checkAiConnection({ ...common, registeredProxyEndpoint: '' }, { pluginId: 'plugin' })
  ).toBe('blocked-request');
  expect(stored).not.toHaveBeenCalled();
  expect(await checkAiConnection(common, { pluginId: 'plugin' })).toBe('tool-unsupported');
  expect(stored).toHaveBeenCalledWith(
    'plugin',
    endpoint,
    'POST',
    expect.not.objectContaining({ authorization: expect.anything() }),
    expect.any(String)
  );
});
test('認証エラーを分類し、診断を自動再試行しない', async () => {
  const { proxy } = setup(false, 401);
  expect(await checkAiConnection(common, { apiKey: 'test-key' })).toBe('auth');
  expect(proxy).toHaveBeenCalledTimes(1);
});
