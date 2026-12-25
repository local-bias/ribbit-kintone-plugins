import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNotifyEventHandler } from './desktop';
import { isProxyTokenRegistered, registerProxyToken } from './proxy';

describe('record-notify kintone helpers', () => {
  const originalKintone = (globalThis as { kintone?: unknown }).kintone;
  const originalLocation = (globalThis as { location?: unknown }).location;

  beforeEach(() => {
    vi.useRealTimers();
    (globalThis as { location?: unknown }).location = { origin: 'https://example.cybozu.com' };
  });

  afterEach(() => {
    (globalThis as { kintone?: unknown }).kintone = originalKintone;
    (globalThis as { location?: unknown }).location = originalLocation;
    vi.restoreAllMocks();
  });

  it('isProxyTokenRegistered はヘッダー有無と例外を安全に判定する', () => {
    const getProxyConfig = vi.fn().mockReturnValue({ headers: { 'X-Token': 'abc' } });
    (globalThis as { kintone?: unknown }).kintone = {
      plugin: { app: { getProxyConfig } },
    };
    expect(isProxyTokenRegistered('https://api.example.test/post')).toBe(true);
    expect(getProxyConfig).toHaveBeenCalledWith('https://api.example.test/post', 'POST');

    getProxyConfig.mockReturnValue({ headers: {} });
    expect(isProxyTokenRegistered('https://api.example.test/post')).toBe(false);

    getProxyConfig.mockImplementation(() => {
      throw new Error('unavailable');
    });
    expect(isProxyTokenRegistered('https://api.example.test/post')).toBe(false);
  });

  it('registerProxyToken はコールバック成功・例外・タイムアウトを処理する', async () => {
    const setProxyConfig = vi.fn(
      (
        _url: string,
        _method: string,
        _headers: Record<string, string>,
        _data: unknown,
        cb: () => void
      ) => {
        cb();
      }
    );
    (globalThis as { kintone?: unknown }).kintone = {
      plugin: { app: { setProxyConfig } },
    };
    await registerProxyToken('https://api.example.test/post', { 'X-Token': 'abc' });
    expect(setProxyConfig).toHaveBeenCalledWith(
      'https://api.example.test/post',
      'POST',
      { 'X-Token': 'abc' },
      {},
      expect.any(Function)
    );

    vi.useFakeTimers();
    setProxyConfig.mockImplementation(() => {});
    const pending = registerProxyToken(
      'https://api.example.test/post',
      { 'X-Token': 'abc' },
      { timeoutMs: 50 }
    );
    const assertion = expect(pending).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
  });

  it('createNotifyEventHandler は条件生成・並列送信・一部失敗時の alert 通知を行う', async () => {
    const alertSpy = vi.fn();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    (globalThis as { window?: unknown }).window = { alert: alertSpy };
    (globalThis as { kintone?: unknown }).kintone = {
      app: { getId: () => 42 },
      getLoginUser: () => ({ name: '佐藤' }),
    };

    const sendMessage = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('rate limited'));

    const handler = createNotifyEventHandler({
      restoreConditions: () => [{ id: '1' }, { id: '2' }],
      guestSpaceId: 7,
      pluginNameForLog: 'TestNotify',
      getTriggerLabel: () => '追加',
      getSendErrorMessage: () => '送信失敗',
      planMessage: (condition, context) => ({
        id: condition.id,
        url: context.recordUrl,
        user: context.userName,
      }),
      sendMessage,
    });

    const event = {
      type: 'app.record.create.submit.success',
      recordId: '9',
      record: {},
    };
    const returned = await handler(event);
    expect(returned).toBe(event);
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage).toHaveBeenNthCalledWith(1, {
      id: '1',
      url: 'https://example.cybozu.com/k/guest/7/42/show#record=9',
      user: '佐藤',
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy).toHaveBeenCalledWith('送信失敗\nrate limited');
  });
});
