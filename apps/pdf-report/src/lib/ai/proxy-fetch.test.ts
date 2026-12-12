import { describe, expect, it, vi } from 'vitest';
import { buildProxyEndpoint, PROXY_MANAGED_API_KEY } from './endpoint';
import {
  buildResponseFromKintoneProxy,
  createKintoneProxyTransport,
  createRestrictedProxyFetch,
  ProxyFetchError,
  sanitizeErrorDetail,
} from './proxy-fetch';

const endpointResult = buildProxyEndpoint({
  providerType: 'openai',
  model: 'gpt-5',
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
});
if (!endpointResult.ok) {
  throw new Error('fixture failed');
}
const openaiEndpoint = endpointResult.endpoint;

describe('buildResponseFromKintoneProxy', () => {
  it('OpenAI/Cloudflare の改行連結 Set-Cookie や不正ヘッダーを含んでも正常な Response を組み立てる', async () => {
    const res = buildResponseFromKintoneProxy([
      '{"id":"resp_1","output":[]}',
      200,
      {
        'Content-Type': 'application/json',
        'Set-Cookie': '__cf_bm=abc123; path=/\n_cfuvid=def456; path=/',
        '': 'HTTP/1.1 200 OK',
        ':status': '200',
        'X-Invalid-Utf8': '日本語ヘッダー値',
      },
    ]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(res.headers.get('set-cookie')).toContain('__cf_bm=abc123');
    expect(res.headers.get('set-cookie')).toContain('_cfuvid=def456');
    expect(await res.json()).toEqual({ id: 'resp_1', output: [] });
  });

  it('204 / 304 の null-body ステータスでも TypeError を投げず Response を返す', () => {
    expect(buildResponseFromKintoneProxy(['', 204, {}]).status).toBe(204);
    expect(buildResponseFromKintoneProxy(['', 304, {}]).status).toBe(304);
  });

  it('範囲外ステータスや不正なタプル形式は ProxyFetchError(invalid-response) にする', () => {
    expect(() => buildResponseFromKintoneProxy(['', 0, {}])).toThrow(ProxyFetchError);
    expect(() => buildResponseFromKintoneProxy(['', 600, {}])).toThrow(ProxyFetchError);
    expect(() => buildResponseFromKintoneProxy(null)).toThrow(ProxyFetchError);
  });
});

describe('createKintoneProxyTransport', () => {
  it('設定画面で getProxyConfig が取得できる場合は kintone.proxy へ認証ヘッダーを付与して送信する', async () => {
    const proxy = vi.fn(async () => ['{"ok":true}', 200, { 'content-type': 'application/json' }]);
    const pluginProxy = vi.fn();
    const getProxyConfig = vi.fn(() => ({
      headers: { authorization: 'Bearer sk-secret-1234567890' },
      data: {},
    }));

    const transport = createKintoneProxyTransport({
      pluginId: 'plugin-1',
      endpoint: openaiEndpoint,
      kintoneApi: {
        proxy,
        plugin: { app: { proxy: pluginProxy, getProxyConfig } },
      },
    });

    const restricted = createRestrictedProxyFetch({
      endpoint: openaiEndpoint,
      proxyFetch: transport,
    });

    const response = await restricted(openaiEndpoint.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PROXY_MANAGED_API_KEY}`,
        'content-type': 'application/json',
      },
      body: '{"model":"gpt-5"}',
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(getProxyConfig).toHaveBeenCalledWith(openaiEndpoint.url, 'POST');
    expect(proxy).toHaveBeenCalledWith(
      openaiEndpoint.url,
      'POST',
      {
        'content-type': 'application/json',
        authorization: 'Bearer sk-secret-1234567890',
      },
      '{"model":"gpt-5"}'
    );
    expect(pluginProxy).not.toHaveBeenCalled();
  });

  it('getProxyConfig が null の通常画面では kintone.plugin.app.proxy へフォールバックする', async () => {
    const proxy = vi.fn();
    const pluginProxy = vi.fn(async () => ['{"ok":true}', 200, {}]);
    const getProxyConfig = vi.fn(() => null);

    const transport = createKintoneProxyTransport({
      pluginId: 'plugin-1',
      endpoint: openaiEndpoint,
      kintoneApi: {
        proxy,
        plugin: { app: { proxy: pluginProxy, getProxyConfig } },
      },
    });

    const restricted = createRestrictedProxyFetch({
      endpoint: openaiEndpoint,
      proxyFetch: transport,
    });

    const response = await restricted(openaiEndpoint.url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${PROXY_MANAGED_API_KEY}`,
        'content-type': 'application/json',
      },
      body: '{"model":"gpt-5"}',
    });

    expect(response.status).toBe(200);
    expect(pluginProxy).toHaveBeenCalledWith(
      'plugin-1',
      openaiEndpoint.url,
      'POST',
      { 'content-type': 'application/json' },
      '{"model":"gpt-5"}'
    );
    expect(proxy).not.toHaveBeenCalled();
  });

  it('許可されていない URL への送信は通信前に blocked で拒否し、認証ヘッダーも読み出さない', async () => {
    const proxy = vi.fn();
    const getProxyConfig = vi.fn(() => ({ headers: { authorization: 'Bearer sk-secret' } }));

    const restricted = createRestrictedProxyFetch({
      endpoint: openaiEndpoint,
      proxyFetch: createKintoneProxyTransport({
        pluginId: 'plugin-1',
        endpoint: openaiEndpoint,
        kintoneApi: { proxy, plugin: { app: { getProxyConfig } } },
      }),
    });

    await expect(
      restricted('https://evil.example.com/v1/responses', { method: 'POST', body: '{}' })
    ).rejects.toMatchObject({ kind: 'blocked' });
    expect(getProxyConfig).not.toHaveBeenCalled();
    expect(proxy).not.toHaveBeenCalled();
  });

  it('createKintoneProxyTransport 単体でも不一致URL・メソッドを拒否し認証ヘッダーを読み出さない', async () => {
    const proxy = vi.fn();
    const getProxyConfig = vi.fn(() => ({ headers: { authorization: 'Bearer sk-secret' } }));

    const transport = createKintoneProxyTransport({
      pluginId: 'plugin-1',
      endpoint: openaiEndpoint,
      kintoneApi: { proxy, plugin: { app: { getProxyConfig } } },
    });

    await expect(
      transport('https://evil.example.com/v1/responses', { method: 'POST', body: '{}' })
    ).rejects.toMatchObject({ kind: 'blocked' });
    await expect(transport(openaiEndpoint.url, { method: 'GET' })).rejects.toMatchObject({
      kind: 'blocked',
    });
    expect(getProxyConfig).not.toHaveBeenCalled();
    expect(proxy).not.toHaveBeenCalled();
  });
});

describe('sanitizeErrorDetail', () => {
  it('エラー詳細内の Bearer / OpenAI / Google / Anthropic / Azure のキーをマスクする', () => {
    expect(sanitizeErrorDetail('Failed with Bearer abc.def_123 and sk-proj1234567890')).toBe(
      'Failed with Bearer [REDACTED] and sk-[REDACTED]'
    );
    expect(
      sanitizeErrorDetail(
        'key=AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234 x-api-key: secret123 {"api-key":"az999"}'
      )
    ).toBe('key=AIza[REDACTED] x-api-key: [REDACTED] {api-key: [REDACTED]}');
  });
});
