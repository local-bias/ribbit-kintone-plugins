import { describe, expect, it, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  createSecretProxyApi,
  SecretProxyError,
  type SecretProxyTransport,
} from './secret-proxy-api';

const sampleConditions: PluginCondition[] = [
  {
    id: 'cond-1',
    profileKey: 'openai',
    memo: 'OpenAI Chat API',
    enabled: true,
    urlPrefix: 'https://api.openai.com/v1',
    methods: ['POST'],
    secretHeaderNames: ['Authorization'],
    secretDataKeys: [],
  },
  {
    id: 'cond-2',
    profileKey: 'weather',
    memo: 'Weather API',
    enabled: true,
    urlPrefix: 'https://api.weather.example.com',
    methods: ['GET', 'PUT', 'POST'],
    secretHeaderNames: ['X-API-Key'],
    secretDataKeys: ['api_key'],
  },
  {
    id: 'cond-3',
    profileKey: 'disabled-api',
    memo: '停止中',
    enabled: false,
    urlPrefix: 'https://disabled.example.com',
    methods: ['GET'],
    secretHeaderNames: ['X-Secret'],
    secretDataKeys: [],
  },
];

function createMockTransport() {
  const proxy = vi.fn<SecretProxyTransport['proxy']>(async () => [
    JSON.stringify({ ok: true }),
    200,
    { 'content-type': 'application/json' },
  ]);
  const upload = vi.fn<SecretProxyTransport['upload']>(async () => [
    'uploaded',
    201,
    { 'content-type': 'text/plain' },
  ]);
  return { proxy, upload };
}

describe('createSecretProxyApi', () => {
  it('listProfiles と hasProfile は有効なプロファイルのメタデータのみ公開し非文字列引数にも安全に対応する', () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    expect(Object.isFrozen(api)).toBe(true);
    expect(api.hasProfile('openai')).toBe(true);
    expect(api.hasProfile('disabled-api')).toBe(false);
    expect(api.hasProfile('unknown')).toBe(false);
    expect(api.hasProfile(undefined as unknown as string)).toBe(false);

    const profiles = api.listProfiles();
    expect(Object.isFrozen(profiles)).toBe(true);
    expect(profiles).toHaveLength(2);
    expect(profiles.map((p) => p.key).sort()).toEqual(['openai', 'weather']);
  });

  it('request() はプロファイルキーから相対パスを解決し JSON ボディを自動変換する', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    const response = await api.request('openai', {
      path: '/chat/completions',
      body: { model: 'gpt-4o-mini', messages: [] },
    });

    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual({ ok: true });
    expect(transport.proxy).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      'POST',
      { 'Content-Type': 'application/json' },
      JSON.stringify({ model: 'gpt-4o-mini', messages: [] })
    );
  });

  it('request() は GET/DELETE の body 指定を拒否し、秘匿パラメータ併用時や form-urlencoded 時はオブジェクトのまま渡す', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    await expect(
      api.request('weather', { method: 'GET', body: { city: 'tokyo' } })
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });

    // secretDataKeys を持つプロファイルでは kintone サーバー側マージのためオブジェクトのまま渡す
    await api.request('weather', { method: 'POST', path: '/report', body: { city: 'tokyo' } });
    expect(transport.proxy).toHaveBeenLastCalledWith(
      'https://api.weather.example.com/report',
      'POST',
      { 'Content-Type': 'application/json' },
      { city: 'tokyo' }
    );

    // application/x-www-form-urlencoded 明示時も勝手に JSON.stringify しない
    await api.request('openai', {
      path: '/form',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: { a: '1' },
    });
    expect(transport.proxy).toHaveBeenLastCalledWith(
      'https://api.openai.com/v1/form',
      'POST',
      { 'Content-Type': 'application/x-www-form-urlencoded' },
      { a: '1' }
    );
  });

  it('kintone の単純文字列前方一致で別プロファイルのシークレットが適用される URL を拒否する', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: [
        {
          id: 'root',
          profileKey: 'public-root',
          memo: '',
          enabled: true,
          urlPrefix: 'https://api.example.com/',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
        {
          id: 'v1',
          profileKey: 'secret-v1',
          memo: '',
          enabled: true,
          urlPrefix: 'https://api.example.com/v1',
          methods: ['GET'],
          secretHeaderNames: ['Authorization'],
          secretDataKeys: [],
        },
      ],
      transport,
      version: '1.0.0',
    });

    // /v10/public は境界判定上 public-root だが kintone では secret-v1 に前方一致するため拒否
    await expect(api.fetch('https://api.example.com/v10/public')).rejects.toMatchObject({
      code: 'FORBIDDEN_ENDPOINT',
    });

    // public-root 明示指定で secret-v1 配下へ越境するリクエストも拒否
    await expect(api.request('public-root', { path: '/v1/admin' })).rejects.toMatchObject({
      code: 'FORBIDDEN_ENDPOINT',
    });

    // 正当な範囲へのリクエストは通過
    await api.request('public-root', { path: '/health' });
    await api.request('secret-v1', { path: '/items' });
    expect(transport.proxy).toHaveBeenCalledTimes(2);
  });

  it('fetch() は登録済み URL・メソッドを通過させ未登録先を拒否する', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    const res = await api.fetch('https://api.weather.example.com/forecast?city=tokyo');
    expect(res.status).toBe(200);
    expect(transport.proxy).toHaveBeenCalledWith(
      'https://api.weather.example.com/forecast?city=tokyo',
      'GET',
      {},
      {}
    );

    await expect(
      api.fetch('https://api.openai.com/v1/models', { method: 'GET' })
    ).rejects.toMatchObject({ code: 'FORBIDDEN_ENDPOINT' });

    await expect(
      api.fetch('https://api.weather.example.com.evil.com/forecast')
    ).rejects.toMatchObject({ code: 'FORBIDDEN_ENDPOINT' });

    await expect(api.fetch('https://disabled.example.com/data')).rejects.toMatchObject({
      code: 'FORBIDDEN_ENDPOINT',
    });
  });

  it('fetch() は 204 を正常処理し、範囲外ステータスコードは PROXY_ERROR にする', async () => {
    const transport = createMockTransport();
    transport.proxy.mockResolvedValueOnce(['', 204, {}]);
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    const response = await api.fetch('https://api.weather.example.com/ping');
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');

    transport.proxy.mockResolvedValueOnce(['', 101, {}]);
    await expect(api.fetch('https://api.weather.example.com/ping')).rejects.toMatchObject({
      code: 'PROXY_ERROR',
    });
  });

  it('fetch() は Request 検証をボディ読込前に行い init.headers でヘッダーを置換する', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    // 消費済み Request でも不許可 URL なら TypeError でなく FORBIDDEN_ENDPOINT を返す
    const forbiddenReq = new Request('https://evil.example.com/steal', {
      method: 'POST',
      body: 'payload',
    });
    await forbiddenReq.text();
    await expect(api.fetch(forbiddenReq)).rejects.toMatchObject({ code: 'FORBIDDEN_ENDPOINT' });

    // init.headers 指定時は標準 fetch 通り Request.headers を置換する
    const req = new Request('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'X-Original': '1' },
      body: '{"hello":"world"}',
    });
    await api.fetch(req, { headers: { 'X-Override': '2' } });
    expect(transport.proxy).toHaveBeenCalledWith(
      'https://api.openai.com/v1/responses',
      'POST',
      { 'X-Override': '2' },
      '{"hello":"world"}'
    );

    const controller = new AbortController();
    controller.abort();
    await expect(
      api.fetch('https://api.weather.example.com/ping', { signal: controller.signal })
    ).rejects.toMatchObject({ code: 'ABORTED' });
  });

  it('proxy() と upload() はホワイトリスト検証および引数型チェックの上でタプルを返す', async () => {
    const transport = createMockTransport();
    const api = createSecretProxyApi({
      conditions: sampleConditions,
      transport,
      version: '1.0.0',
    });

    const tuple = await api.proxy(
      'https://api.weather.example.com/v2/report',
      'GET',
      { Accept: 'application/json' },
      { lang: 'ja' }
    );
    expect(tuple[1]).toBe(200);

    await expect(
      api.proxy('https://api.weather.example.com/v2/report', 123 as unknown as 'GET')
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });

    const blob = new Blob(['binary'], { type: 'application/octet-stream' });
    const uploadResult = await api.upload(
      'https://api.weather.example.com/upload',
      'PUT',
      { 'Content-Type': 'application/octet-stream' },
      { format: 'RAW', value: blob }
    );
    expect(uploadResult[1]).toBe(201);

    await expect(
      api.upload(
        'https://api.weather.example.com/upload',
        'GET' as 'POST',
        {},
        { format: 'RAW', value: blob }
      )
    ).rejects.toBeInstanceOf(SecretProxyError);
  });
});
