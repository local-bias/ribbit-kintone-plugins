import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyProvisionError,
  createKintoneApiRequester,
  type KintoneApiRequester,
  provisionKintoneApp,
} from './app-provisioner';

const noSleep = async () => {};

describe('classifyProvisionError', () => {
  it('権限・競合・未知エラーを分類する', () => {
    expect(classifyProvisionError({ code: 'CB_NO02', message: '権限なし' })).toEqual({
      kind: 'permission',
      detail: 'CB_NO02: 権限なし',
      createdAppId: undefined,
    });
    expect(classifyProvisionError({ code: 'GAIA_CO02', message: '競合' }, '12')).toEqual({
      kind: 'conflict',
      detail: 'GAIA_CO02: 競合',
      createdAppId: '12',
    });
    expect(classifyProvisionError(new Error('その他'))).toEqual({
      kind: 'unknown',
      detail: 'その他',
      createdAppId: undefined,
    });
  });
});

describe('provisionKintoneApp', () => {
  it('通常スペースでアプリ作成→フィールド追加→デプロイ待機→運用フィールド取得を完了する', async () => {
    const calls: { path: string; method: string; body: Record<string, unknown>; guest?: string }[] =
      [];
    let pollCount = 0;
    const request: KintoneApiRequester = vi.fn(async (path, method, body, guest) => {
      calls.push({ path, method, body, guest });
      if (path === '/k/v1/preview/app.json' && method === 'POST') {
        return { app: '101', revision: '1' } as never;
      }
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' } as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') {
        return {} as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        pollCount += 1;
        return {
          apps: [{ app: '101', status: pollCount >= 2 ? 'SUCCESS' : 'PROCESSING' }],
        } as never;
      }
      if (path === '/k/v1/app/form/fields.json' && method === 'GET') {
        return {
          properties: {
            b: { code: 'b', label: 'B', type: 'SINGLE_LINE_TEXT' },
            a: { code: 'a', label: 'A', type: 'SINGLE_LINE_TEXT' },
          },
        } as never;
      }
      throw new Error(`Unexpected call: ${method} ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '  テンプレート管理  ',
      properties: { title: { type: 'SINGLE_LINE_TEXT', code: 'title', label: 'タイトル' } },
      request,
      sleep: noSleep,
      pollIntervalMs: 0,
      maxPollAttempts: 5,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.appId).toBe('101');
    expect(result.spaceId).toBe('');
    expect(result.fields.map((f) => f.label)).toEqual(['A', 'B']);
    expect(calls[0]).toEqual({
      path: '/k/v1/preview/app.json',
      method: 'POST',
      body: { name: 'テンプレート管理' },
      guest: undefined,
    });
    expect(calls[2]).toEqual({
      path: '/k/v1/preview/app/deploy.json',
      method: 'POST',
      body: { apps: [{ app: '101', revision: '2' }] },
      guest: undefined,
    });
  });

  it('アプリ名が空または空白のみの場合は API を呼ばずエラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn();
    const result = await provisionKintoneApp({
      name: '   ',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'unknown', detail: 'app name is required' },
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('ゲストスペースでは defaultThread を取得して同じゲストスペース内へ作成する', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method, _body, guest) => {
      expect(guest).toBe('9');
      if (path === '/k/v1/space.json') return { defaultThread: '55' } as never;
      if (path === '/k/v1/preview/app.json') return { app: '200', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' } as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '200', status: 'SUCCESS' }] } as never;
      }
      if (path === '/k/v1/app/form/fields.json') return { properties: {} } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      guestSpaceId: '9',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.appId).toBe('200');
    expect(result.spaceId).toBe('9');
    expect(request).toHaveBeenCalledWith(
      '/k/v1/preview/app.json',
      'POST',
      { name: '管理アプリ', space: '9', thread: '55' },
      '9'
    );
  });

  it('ゲストスペースの defaultThread が null の場合は space-unavailable エラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path) => {
      if (path === '/k/v1/space.json') return { defaultThread: null } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      guestSpaceId: '9',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'space-unavailable', detail: 'defaultThread not found' },
    });
  });

  it('権限エラーを permission として分類する', async () => {
    const request: KintoneApiRequester = vi.fn(async () => {
      throw { code: 'CB_NO02', message: '権限がありません。' };
    });
    const result = await provisionKintoneApp({
      name: '管理アプリ',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'permission', detail: 'CB_NO02: 権限がありません。', createdAppId: undefined },
    });
  });

  it('フィールド追加失敗時はリビジョン指定で revert を試み、作成済みアプリ ID を返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '300', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') {
        throw { code: 'GAIA_FO01', message: 'フィールド作成エラー' };
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result).toEqual({
      status: 'error',
      error: {
        kind: 'unknown',
        detail: 'GAIA_FO01: フィールド作成エラー',
        createdAppId: '300',
      },
    });
    expect(request).toHaveBeenCalledWith(
      '/k/v1/preview/app/deploy.json',
      'POST',
      { apps: [{ app: '300', revision: '1' }], revert: true },
      undefined
    );
  });

  it('deploy 失敗時はリビジョン指定で revert を試み、失敗時は診断メッセージを付与する', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method, body) => {
      if (path === '/k/v1/preview/app.json') return { app: '102', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' } as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') {
        if (body.revert) {
          throw new Error('revert error');
        }
        return {} as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '102', status: 'FAIL' }] } as never;
      }
      throw new Error(`Unexpected call: ${method} ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '失敗テスト',
      properties: {},
      request,
      sleep: noSleep,
    });

    expect(result.status).toBe('error');
    if (result.status !== 'error') return;
    expect(result.error.kind).toBe('deploy-failed');
    expect(result.error.createdAppId).toBe('102');
    expect(result.error.detail).toContain('revert skipped or failed');
  });

  it('deploy タイムアウト時は進行中の反映を取り消さないよう revert を送らない', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '302', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') return { revision: '2' } as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '302', status: 'PROCESSING' }] } as never;
      }
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      properties: {},
      request,
      sleep: noSleep,
      maxPollAttempts: 2,
    });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'timeout', detail: 'deploy timeout', createdAppId: '302' },
    });
    expect(request).not.toHaveBeenCalledWith(
      '/k/v1/preview/app/deploy.json',
      'POST',
      expect.objectContaining({ revert: true }),
      undefined
    );
  });

  it('フィールド追加時の競合エラーでは revert を行わず注記付き conflict エラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path) => {
      if (path === '/k/v1/preview/app.json') return { app: '303', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') {
        throw { code: 'GAIA_CO02', message: 'revision conflict' };
      }
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result.status).toBe('error');
    if (result.status !== 'error') return;
    expect(result.error.kind).toBe('conflict');
    expect(result.error.createdAppId).toBe('303');
    expect(result.error.detail).toContain('auto-revert skipped due to conflict');
    expect(request).not.toHaveBeenCalledWith(
      '/k/v1/preview/app/deploy.json',
      'POST',
      expect.objectContaining({ revert: true }),
      undefined
    );
  });

  it('deploy 開始後の失敗（本番フィールド取得エラー）では revert を行わず注記付きで返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '304', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') return { revision: '2' } as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '304', status: 'SUCCESS' }] } as never;
      }
      if (path === '/k/v1/app/form/fields.json') {
        throw new Error('temporary network failure');
      }
      throw new Error(`unexpected: ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '管理アプリ',
      properties: {},
      request,
      sleep: noSleep,
    });
    expect(result.status).toBe('error');
    if (result.status !== 'error') return;
    expect(result.error.createdAppId).toBe('304');
    expect(result.error.detail).toContain('deploy already started');
    expect(request).not.toHaveBeenCalledWith(
      '/k/v1/preview/app/deploy.json',
      'POST',
      expect.objectContaining({ revert: true }),
      undefined
    );
  });
});

describe('createKintoneApiRequester', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('通常スペース・ゲストスペースの URL を正しく組み立て、不正な guestSpaceId を拒否する', async () => {
    const apiMock = vi.fn(async () => ({ ok: true }));
    const urlMock = vi.fn((path: string) => path);
    const kintoneApi = Object.assign(apiMock, { url: urlMock });
    vi.stubGlobal('kintone', { api: kintoneApi });

    const request = createKintoneApiRequester();

    await request('/k/v1/preview/app.json', 'POST', { name: 'A' });
    expect(urlMock).toHaveBeenCalledWith('/k/v1/preview/app.json', false);
    expect(apiMock).toHaveBeenLastCalledWith('/k/v1/preview/app.json', 'POST', { name: 'A' });

    await request('/k/v1/preview/app.json', 'POST', { name: 'B' }, '12');
    expect(apiMock).toHaveBeenLastCalledWith('/k/guest/12/v1/preview/app.json', 'POST', {
      name: 'B',
    });

    await expect(
      request('/k/v1/preview/app.json', 'POST', { name: 'C' }, '../bad')
    ).rejects.toThrow('Invalid guestSpaceId');
  });
});
