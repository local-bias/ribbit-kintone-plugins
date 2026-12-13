import { afterEach, expect, test, vi } from 'vitest';
import { createTestCommonConfig } from '@/test/fixtures';
import { checkChatConfig } from './chat-availability';
import { checkAiConnection } from './connection';
import { buildAuthHeaders, buildProxyEndpoint, requiresKeyReentry } from './endpoint';
import { classifyAiError } from './errors';
import { createKintoneModel } from './kintone-model';
import { KINTONE_MODELS } from './kintone-settings';
import { createLanguageModel } from './provider-factory';
import { planProxySave } from './proxy-save';

const common = createTestCommonConfig({
  providerType: 'kintone',
  model: 'external-model',
  kintoneModel: KINTONE_MODELS[0],
  registeredProxyEndpoint: '',
  additionalSystemPrompt: 'private-instructions',
  temperature: 1.9,
  maxOutputTokens: 65536,
});
const model = createKintoneModel(common.kintoneModel);
const options = {
  prompt: [{ role: 'user' as const, content: [{ type: 'text' as const, text: 'Hello' }] }],
};
const reply = { action: 'reply', content: 'ok', complete: true };
const setup = (...parts: unknown[]) => {
  const generateText = vi.fn(async (_request: unknown) => ({
    partialOutputStream: new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(part);
        controller.close();
      },
    }),
  }));
  const proxy = vi.fn();
  vi.stubGlobal('kintone', { ai: { generateText }, proxy, plugin: { app: { proxy } } });
  return { generateText, proxy };
};
afterEach(() => vi.unstubAllGlobals());

test('外部キーは不要で、設定切り替え時は古い登録だけを解除する', async () => {
  expect(checkChatConfig(common)).toEqual({ ok: true, endpoint: { kind: 'kintone' } });
  expect(requiresKeyReentry('', common)).toBe(false);
  expect(buildProxyEndpoint(common).ok).toBe(false);
  expect(buildAuthHeaders('kintone', 'dummy')).toEqual({});
  const old = { endpoint: 'https://api.openai.com/v1/responses', keyRegistered: true };
  expect(planProxySave(common, 'ignored', old)).toEqual({
    ok: true,
    register: null,
    unregister: old.endpoint,
    registeredProxyEndpoint: '',
    confirmDestination: false,
  });
  expect(planProxySave(common, '', { endpoint: '', keyRegistered: false })).toMatchObject({
    ok: true,
    register: null,
    unregister: null,
  });
  const invalid = { ...common, kintoneModel: 'other' };
  expect(checkChatConfig(invalid).ok).toBe(false);
  expect(planProxySave(invalid, '', old).ok).toBe(false);
  expect(await createLanguageModel(common, null)).toMatchObject({ provider: 'kintone' });
});

test('接続確認は操作画面から固定のpingだけを送る。キー・指示・プロキシを使わない', async () => {
  const { generateText, proxy } = setup({
    action: 'ping',
    content: '{"value":"ok"}',
    complete: true,
  });
  expect(await checkAiConnection(common, { apiKey: 'ignored' })).toBe('blocked-request');
  expect(await checkAiConnection(common, { pluginId: 'plugin' })).toBe('success');
  expect(generateText).toHaveBeenCalledTimes(1);
  const request = generateText.mock.calls[0]?.[0];
  expect(request).toMatchObject({
    model: common.kintoneModel,
    maxTokens: 1024,
    output: { properties: { action: { enum: ['ping'] } } },
  });
  expect(JSON.stringify(request)).not.toMatch(/private-instructions|ignored|temperature|apiKey/);
  expect(proxy).not.toHaveBeenCalled();
});

test('最後の構造化出力のみ採用し、上限・温度はAPIラボの制約に合わせる', async () => {
  const { generateText } = setup(
    { action: 'delete_asset', complete: true, content: '{"id":"1"}' },
    reply
  );
  const result = await model.doGenerate({ ...options, temperature: 1.9, maxOutputTokens: 30000 });
  expect(result.content).toEqual([{ type: 'text', text: 'ok' }]);
  expect(generateText.mock.calls[0]?.[0]).toMatchObject({ maxTokens: 8192 });
  expect(generateText.mock.calls[0]?.[0]).not.toHaveProperty('temperature');
});
test.each([
  {},
  { ...reply, complete: false },
  { ...reply, action: 'read_asset' },
  { ...reply, action: 'delete_asset', content: '{"id":"1"}' },
  { ...reply, action: 'ping', content: '{"value":' },
  { ...reply, action: 'ping', content: 'null' },
  { ...reply, action: 'ping', approved: true },
])('欠損・未知のツール・壊れたJSON・承認の混入を拒否する %#', async (value) => {
  setup(value);
  await expect(
    model.doGenerate({
      ...options,
      tools: [{ type: 'function', name: 'ping', inputSchema: { type: 'object' } }],
    })
  ).rejects.toMatchObject({ kind: 'kintone-output' });
});

test('API未提供・実行拒否を区別しプロバイダーの生エラーを出さない', async () => {
  vi.stubGlobal('kintone', {});
  expect(await checkAiConnection(common, { pluginId: 'plugin' })).toBe('kintone-unavailable');
  const { generateText } = setup();
  generateText.mockRejectedValue(new Error('sensitive'));
  expect(await checkAiConnection(common, { pluginId: 'plugin' })).toBe('kintone-failed');
  expect(generateText).toHaveBeenCalledTimes(1);
  try {
    await model.doGenerate(options);
    expect.unreachable();
  } catch (error) {
    expect(classifyAiError(error)).toEqual({ kind: 'kintone-failed', detail: '', retryable: true });
  }
});
test('応答待ちの停止で即座に中断し、後から届いたストリームを破棄する', async () => {
  const { generateText } = setup();
  const cancelled = vi.fn();
  let deliver = () => {};
  generateText.mockImplementation(
    () =>
      new Promise((resolve) => {
        deliver = () => resolve({ partialOutputStream: new ReadableStream({ cancel: cancelled }) });
      })
  );
  const controller = new AbortController();
  const task = model.doGenerate({ ...options, abortSignal: controller.signal });
  controller.abort();
  await expect(task).rejects.toMatchObject({ name: 'AbortError' });
  deliver();
  await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce());
});

test('ストリームが途切れたときはタイムアウトし、途中の操作を返さない', async () => {
  vi.useFakeTimers();
  try {
    const cancelled = vi.fn();
    const { generateText } = setup();
    generateText.mockResolvedValue({
      partialOutputStream: new ReadableStream({
        start(controller) {
          controller.enqueue(reply);
        },
        cancel: cancelled,
      }),
    });
    const task = expect(model.doGenerate(options)).rejects.toMatchObject({ kind: 'timeout' });
    await vi.advanceTimersByTimeAsync(90000);
    await task;
    expect(cancelled).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

test('保存前にkintone AIを試して元に戻しても、外部モデルとキー登録を保持する', () => {
  const endpoint = 'https://api.openai.com/v1/responses';
  const original = {
    ...common,
    providerType: 'openai' as const,
    registeredProxyEndpoint: endpoint,
  };
  const native = { ...original, providerType: 'kintone' as const, kintoneModel: KINTONE_MODELS[1] };
  const restored = { ...native, providerType: original.providerType };
  expect(restored.model).toBe('external-model');
  expect(planProxySave(restored, '', { endpoint, keyRegistered: true })).toMatchObject({
    ok: true,
    register: null,
    unregister: null,
    registeredProxyEndpoint: endpoint,
  });
});
