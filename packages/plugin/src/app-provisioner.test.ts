import { describe, expect, it, vi } from 'vitest';
import {
  classifyProvisionError,
  type KintoneApiRequester,
  provisionKintoneApp,
} from './app-provisioner';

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
  it('アプリ作成→フィールド追加→デプロイ待機→運用フィールド取得を完了する', async () => {
    let pollCount = 0;
    const request = vi.fn(async (path: string, method: string) => {
      if (path === '/k/v1/preview/app.json' && method === 'POST') {
        return { app: '101', revision: '1' };
      }
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' };
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') {
        return {};
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        pollCount += 1;
        return { apps: [{ app: '101', status: pollCount >= 2 ? 'SUCCESS' : 'PROCESSING' }] };
      }
      if (path === '/k/v1/app/form/fields.json' && method === 'GET') {
        return {
          properties: {
            b: { code: 'b', label: 'B', type: 'SINGLE_LINE_TEXT' },
            a: { code: 'a', label: 'A', type: 'SINGLE_LINE_TEXT' },
          },
        };
      }
      throw new Error(`Unexpected call: ${method} ${path}`);
    });

    const result = await provisionKintoneApp({
      name: 'テンプレート管理',
      properties: { title: { type: 'SINGLE_LINE_TEXT', code: 'title', label: 'タイトル' } },
      request: request as unknown as KintoneApiRequester,
      sleep: async () => {},
      pollIntervalMs: 0,
      maxPollAttempts: 5,
    });

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.appId).toBe('101');
      expect(result.fields.map((f) => f.label)).toEqual(['A', 'B']);
    }
  });

  it('deploy-failed 時にリビジョン指定で revert を試み、失敗時は診断メッセージを付与する', async () => {
    const request = vi.fn(async (path: string, method: string, body: Record<string, unknown>) => {
      if (path === '/k/v1/preview/app.json' && method === 'POST') {
        return { app: '102', revision: '1' };
      }
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' };
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') {
        if (body.revert) {
          throw new Error('revert error');
        }
        return {};
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '102', status: 'FAIL' }] };
      }
      throw new Error(`Unexpected call: ${method} ${path}`);
    });

    const result = await provisionKintoneApp({
      name: '失敗テスト',
      properties: {},
      request: request as unknown as KintoneApiRequester,
      sleep: async () => {},
    });

    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.kind).toBe('deploy-failed');
      expect(result.error.createdAppId).toBe('102');
      expect(result.error.detail).toContain('revert skipped or failed');
    }
  });
});
