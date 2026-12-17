import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyProvisionError,
  createKintoneApiRequester,
  createTemplateApp,
  type KintoneApiRequester,
} from './template-app-provisioner';

const noSleep = async () => {};

describe('createTemplateApp', () => {
  it('通常スペースでアプリ作成→フィールド追加→運用反映→運用フィールド取得を完了する', async () => {
    const calls: { path: string; method: string; body: Record<string, unknown>; guest?: string }[] =
      [];
    let pollCount = 0;
    const request: KintoneApiRequester = vi.fn(async (path, method, body, guest) => {
      calls.push({ path, method, body, guest });
      if (path === '/k/v1/preview/app.json') {
        return { app: '123', revision: '1' } as never;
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
          apps: [{ app: '123', status: pollCount >= 2 ? 'SUCCESS' : 'PROCESSING' }],
        } as never;
      }
      if (path === '/k/v1/app/form/fields.json' && method === 'GET') {
        return {
          properties: {
            template_name: {
              code: 'template_name',
              label: 'テンプレート名',
              type: 'SINGLE_LINE_TEXT',
            },
            template_json: {
              code: 'template_json',
              label: 'テンプレート定義JSON',
              type: 'MULTI_LINE_TEXT',
            },
            base_pdf: { code: 'base_pdf', label: 'ベースPDF', type: 'FILE' },
            continuation_pdf: { code: 'continuation_pdf', label: '続紙PDF', type: 'FILE' },
            custom_font: { code: 'custom_font', label: 'カスタムフォント', type: 'FILE' },
          },
        } as never;
      }
      throw new Error(`unexpected call: ${method} ${path}`);
    });

    const result = await createTemplateApp({
      name: '  帳票テンプレート管理  ',
      request,
      sleep: noSleep,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.appId).toBe('123');
    expect(result.spaceId).toBe('');
    expect(result.fields).toHaveLength(5);
    expect(calls[0]).toEqual({
      path: '/k/v1/preview/app.json',
      method: 'POST',
      body: { name: '帳票テンプレート管理' },
      guest: undefined,
    });
    expect(calls[1]?.path).toBe('/k/v1/preview/app/form/fields.json');
    expect(calls[2]).toEqual({
      path: '/k/v1/preview/app/deploy.json',
      method: 'POST',
      body: { apps: [{ app: '123', revision: '2' }] },
      guest: undefined,
    });
  });

  it('アプリ名が空または空白のみの場合は API を呼ばずエラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn();
    const result = await createTemplateApp({ name: '   ', request, sleep: noSleep });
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
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST')
        return { revision: '2' } as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET')
        return { apps: [{ app: '200', status: 'SUCCESS' }] } as never;
      if (path === '/k/v1/app/form/fields.json') return { properties: {} } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({
      name: '帳票テンプレート管理',
      guestSpaceId: '9',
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
      { name: '帳票テンプレート管理', space: '9', thread: '55' },
      '9'
    );
  });

  it('ゲストスペースの defaultThread が null の場合は space-unavailable エラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path) => {
      if (path === '/k/v1/space.json') return { defaultThread: null } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({
      name: '管理アプリ',
      guestSpaceId: '9',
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
    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'permission', detail: 'CB_NO02: 権限がありません。', createdAppId: undefined },
    });
  });

  it('フィールド追加で失敗した場合はリビジョン指定で revert を試み、作成済みアプリIDを返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '300', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') {
        throw { code: 'GAIA_FO01', message: 'フィールド作成エラー' };
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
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

  it('deploy 失敗時はリビジョン指定で revert を試み、作成済みアプリIDをエラーに含める', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '301', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') return { revision: '2' } as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET')
        return { apps: [{ app: '301', status: 'FAIL' }] } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
    expect(result).toEqual({
      status: 'error',
      error: { kind: 'deploy-failed', detail: 'FAIL', createdAppId: '301' },
    });
    expect(request).toHaveBeenCalledWith(
      '/k/v1/preview/app/deploy.json',
      'POST',
      { apps: [{ app: '301', revision: '2' }], revert: true },
      undefined
    );
  });

  it('deploy タイムアウト時は進行中の反映を取り消さないよう revert を送らない', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json') return { app: '302', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') return { revision: '2' } as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') return {} as never;
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET')
        return { apps: [{ app: '302', status: 'PROCESSING' }] } as never;
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({
      name: '管理アプリ',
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

  it('classifyProvisionError は競合エラーを conflict として分類する', () => {
    expect(classifyProvisionError({ code: 'GAIA_CO02', message: 'conflict' }, '12')).toEqual({
      kind: 'conflict',
      detail: 'GAIA_CO02: conflict',
      createdAppId: '12',
    });
  });

  it('フィールド追加時の競合エラーでは revert を行わず注記付き conflict エラーを返す', async () => {
    const request: KintoneApiRequester = vi.fn(async (path) => {
      if (path === '/k/v1/preview/app.json') return { app: '303', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') {
        throw { code: 'GAIA_CO02', message: 'revision conflict' };
      }
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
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

    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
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

  it('revert 自体が失敗した場合はフォールバック注記を付与する', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method, body) => {
      if (path === '/k/v1/preview/app.json') return { app: '305', revision: '1' } as never;
      if (path === '/k/v1/preview/app/form/fields.json') {
        throw new Error('field error');
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST' && body.revert === true) {
        throw new Error('revert failed');
      }
      throw new Error(`unexpected: ${path}`);
    });

    const result = await createTemplateApp({ name: '管理アプリ', request, sleep: noSleep });
    expect(result.status).toBe('error');
    if (result.status !== 'error') return;
    expect(result.error.createdAppId).toBe('305');
    expect(result.error.detail).toContain('revert skipped or failed');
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
