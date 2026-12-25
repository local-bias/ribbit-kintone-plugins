import { describe, expect, test, vi } from 'vitest';
import { buildExternalProxyEndpoint, PROXY_MANAGED_API_KEY } from './endpoint';
import {
  buildResponseFromKintoneProxy,
  createDiagnosticProxyFetch,
  createKintoneProxyTransport,
  createRestrictedProxyFetch,
  ProxyFetchError,
  sanitizeErrorDetail,
} from './proxy-fetch';

const endpointResult = buildExternalProxyEndpoint({
  providerType: 'openai',
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  model: 'gpt-5',
});
if (!endpointResult.ok) throw new Error(endpointResult.reason);
const endpoint = endpointResult.endpoint;

describe('sanitizeErrorDetail', () => {
  test('Bearer / sk- / AIza / api-key 系をマスクして長文を切り詰める', () => {
    const masked = sanitizeErrorDetail(
      'Authorization: Bearer secret_token_123 sk-abcdefghijklmnop AIzaSy12345678901234567890 x-api-key: mykey'
    );
    expect(masked).not.toContain('secret_token_123');
    expect(masked).not.toContain('sk-abcdefghijklmnop');
    expect(masked).not.toContain('AIzaSy12345678901234567890');
    expect(masked).not.toContain('mykey');
    expect(masked).toContain('Bearer [REDACTED]');
    expect(masked).toContain('sk-[REDACTED]');
    expect(masked).toContain('AIza[REDACTED]');
    expect(sanitizeErrorDetail('a'.repeat(250)).endsWith('…')).toBe(true);
  });
});

describe('buildResponseFromKintoneProxy', () => {
  test('改行連結ヘッダーや非ISO文字を安全に処理し、204/304 は null body で返す', async () => {
    const res = buildResponseFromKintoneProxy([
      '{"ok":true}',
      200,
      {
        'content-type': 'application/json',
        'set-cookie': 'a=1; Path=/\nb=2; Path=/\r\n日本語=invalid',
        ':status': '200',
      },
    ]);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get('set-cookie')).toContain('a=1');
    expect(res.headers.get('set-cookie')).toContain('b=2');

    const empty = buildResponseFromKintoneProxy(['ignored', 204, {}]);
    expect(empty.status).toBe(204);
    expect(await empty.text()).toBe('');

    expect(() => buildResponseFromKintoneProxy('invalid')).toThrow(ProxyFetchError);
    expect(() => buildResponseFromKintoneProxy(['', 999, {}])).toThrow(ProxyFetchError);
  });
});

describe('createKintoneProxyTransport', () => {
  test('設定画面では getProxyConfig + kintone.proxy を使い、通常画面では plugin.app.proxy を使う', async () => {
    const proxy = vi.fn(async () => ['{"id":1}', 200, { 'content-type': 'application/json' }]);
    const pluginProxy = vi.fn(async () => [
      '{"id":2}',
      200,
      { 'content-type': 'application/json' },
    ]);
    const getProxyConfig = vi.fn(() => ({ headers: { Authorization: 'Bearer saved' } }));

    const configTransport = createKintoneProxyTransport({
      pluginId: 'pid',
      endpoint,
      kintoneApi: { proxy, plugin: { app: { proxy: pluginProxy, getProxyConfig } } },
    });
    const res1 = await configTransport(endpoint.url, {
      method: 'POST',
      headers: { authorization: 'Bearer override-me', 'content-type': 'application/json' },
      body: '{}',
    });
    expect(await res1.json()).toEqual({ id: 1 });
    expect(proxy).toHaveBeenCalledWith(
      endpoint.url,
      'POST',
      { 'content-type': 'application/json', Authorization: 'Bearer saved' },
      '{}'
    );
    expect(pluginProxy).not.toHaveBeenCalled();

    getProxyConfig.mockReturnValue(null as never);
    const res2 = await configTransport(endpoint.url, { method: 'POST', body: '{}' });
    expect(await res2.json()).toEqual({ id: 2 });
    expect(pluginProxy).toHaveBeenCalledWith('pid', endpoint.url, 'POST', {}, '{}');

    await expect(
      configTransport('https://evil.example.com', { method: 'POST', body: '{}' })
    ).rejects.toMatchObject({ kind: 'blocked' });
  });
});

describe('createRestrictedProxyFetch / createDiagnosticProxyFetch', () => {
  test('完全一致検証・sentinel ヘッダー除去・3xx 拒否・setTimer タイムアウトを処理する', async () => {
    const seenHeaders: Headers[] = [];
    const restricted = createRestrictedProxyFetch({
      endpoint,
      proxyFetch: async (_url, init) => {
        seenHeaders.push(new Headers(init.headers));
        return new Response('ok', { status: 200 });
      },
    });
    await restricted(endpoint.url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${PROXY_MANAGED_API_KEY}`,
        'content-type': 'application/json',
      },
      body: '{}',
    });
    expect(seenHeaders[0]?.get('authorization')).toBeNull();
    expect(seenHeaders[0]?.get('content-type')).toBe('application/json');

    await expect(
      restricted(`${endpoint.url}?extra=1`, { method: 'POST', body: '{}' })
    ).rejects.toMatchObject({ kind: 'blocked' });

    const redirectFetch = createRestrictedProxyFetch({
      endpoint,
      proxyFetch: async () => new Response('', { status: 302 }),
    });
    await expect(redirectFetch(endpoint.url, { method: 'POST', body: '{}' })).rejects.toMatchObject(
      { kind: 'redirect' }
    );

    let triggerTimeout: (() => void) | undefined;
    const timeoutFetch = createRestrictedProxyFetch({
      endpoint,
      timeoutMs: 10,
      setTimer: (cb) => {
        triggerTimeout = cb;
        return () => {};
      },
      proxyFetch: async () =>
        await new Promise<Response>(() => {
          triggerTimeout?.();
        }),
    });
    await expect(timeoutFetch(endpoint.url, { method: 'POST', body: '{}' })).rejects.toMatchObject({
      kind: 'timeout',
    });
  });

  test('createDiagnosticProxyFetch は apiKey / pluginId モードで適切な API を呼ぶ', async () => {
    const proxy = vi.fn(async () => ['ok', 200, {}]);
    const pluginProxy = vi.fn(async () => ['ok', 200, {}]);

    const apiKeyFetch = createDiagnosticProxyFetch({
      providerType: 'openai',
      endpoint,
      auth: { apiKey: ' live-key ' },
      kintoneApi: { proxy, plugin: { app: { proxy: pluginProxy } } },
    });
    await apiKeyFetch(endpoint.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${PROXY_MANAGED_API_KEY}` },
      body: '{}',
    });
    expect(proxy).toHaveBeenCalledWith(
      endpoint.url,
      'POST',
      { authorization: 'Bearer live-key' },
      '{}'
    );

    const pluginFetch = createDiagnosticProxyFetch({
      providerType: 'openai',
      endpoint,
      auth: { pluginId: 'plug-1' },
      kintoneApi: { proxy, plugin: { app: { proxy: pluginProxy } } },
    });
    await pluginFetch(endpoint.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${PROXY_MANAGED_API_KEY}` },
      body: '{}',
    });
    expect(pluginProxy).toHaveBeenCalledWith('plug-1', endpoint.url, 'POST', {}, '{}');

    const emptyKeyFetch = createDiagnosticProxyFetch({
      providerType: 'openai',
      endpoint,
      auth: { apiKey: '   ' },
      kintoneApi: { proxy, plugin: { app: { proxy: pluginProxy } } },
    });
    await expect(emptyKeyFetch(endpoint.url, { method: 'POST', body: '{}' })).rejects.toMatchObject(
      { kind: 'blocked' }
    );
  });
});
