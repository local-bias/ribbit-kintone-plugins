import { describe, expect, it, vi } from 'vitest';
import { createTemplateApp, type KintoneApiRequester } from './template-app-provisioner';
import {
  TEMPLATE_APP_FIELD_DEFINITIONS,
  toKintoneFormFieldProperties,
} from './template-app-schema';

describe('createTemplateApp', () => {
  it('TEMPLATE_APP_FIELD_DEFINITIONS を preview/app/form/fields.json に渡して作成を完了する', async () => {
    const request: KintoneApiRequester = vi.fn(async (path, method) => {
      if (path === '/k/v1/preview/app.json' && method === 'POST') {
        return { app: '123', revision: '1' } as never;
      }
      if (path === '/k/v1/preview/app/form/fields.json' && method === 'POST') {
        return { revision: '2' } as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'POST') {
        return {} as never;
      }
      if (path === '/k/v1/preview/app/deploy.json' && method === 'GET') {
        return { apps: [{ app: '123', status: 'SUCCESS' }] } as never;
      }
      if (path === '/k/v1/app/form/fields.json' && method === 'GET') {
        return {
          properties: {
            template_name: {
              code: 'template_name',
              label: 'テンプレート名',
              type: 'SINGLE_LINE_TEXT',
            },
          },
        } as never;
      }
      throw new Error(`unexpected call: ${method} ${path}`);
    });

    const result = await createTemplateApp({
      name: '帳票テンプレート管理',
      request,
      sleep: async () => {},
    });

    expect(result.status).toBe('ok');
    expect(request).toHaveBeenCalledWith(
      '/k/v1/preview/app/form/fields.json',
      'POST',
      { app: '123', properties: toKintoneFormFieldProperties(TEMPLATE_APP_FIELD_DEFINITIONS) },
      undefined
    );
  });
});
