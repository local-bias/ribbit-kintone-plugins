import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { createTemplateApp, type KintoneApiRequester } from './template-app-provisioner';
import {
  autoMapTemplateAppFields,
  findDuplicateTemplateAppFieldCodes,
} from './template-app-schema';

describe('template-app-provisioner & schema', () => {
  it('autoMapTemplateAppFields が標準コードと型一致するフィールドを自動マッピングする', () => {
    const fields = [
      { code: 'template_name', type: 'SINGLE_LINE_TEXT', label: 'テンプレート名' },
      { code: 'template_data', type: 'MULTI_LINE_TEXT', label: 'データ' },
      { code: 'template_category', type: 'SINGLE_LINE_TEXT', label: 'カテゴリ' },
      { code: 'target_app_id', type: 'NUMBER', label: '対象アプリID' },
    ] as unknown as kintoneAPI.FieldProperty[];

    const mapped = autoMapTemplateAppFields('99', fields);
    expect(mapped).toEqual({
      appId: '99',
      nameFieldCode: 'template_name',
      dataFieldCode: 'template_data',
      categoryFieldCode: 'template_category',
      descriptionFieldCode: '',
      targetAppIdFieldCode: 'target_app_id',
      scopeFieldCode: '',
    });
  });

  it('findDuplicateTemplateAppFieldCodes が重複フィールドコードを検知する', () => {
    expect(
      findDuplicateTemplateAppFieldCodes({
        appId: '99',
        nameFieldCode: 'f1',
        dataFieldCode: 'f2',
        categoryFieldCode: 'f1',
        descriptionFieldCode: 'f2',
        targetAppIdFieldCode: '',
        scopeFieldCode: '',
      })
    ).toEqual(['f1', 'f2']);

    expect(
      findDuplicateTemplateAppFieldCodes({
        appId: '99',
        nameFieldCode: 'f1',
        dataFieldCode: 'f2',
        categoryFieldCode: 'f3',
        descriptionFieldCode: 'f4',
        targetAppIdFieldCode: 'f5',
        scopeFieldCode: 'f6',
      })
    ).toEqual([]);
  });

  it('createTemplateApp がアプリ作成→フィールド追加→デプロイ完了まで正常実行する', async () => {
    const request: KintoneApiRequester = async (path, method) => {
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
              type: 'SINGLE_LINE_TEXT',
              label: 'テンプレート名',
            },
            template_data: { code: 'template_data', type: 'MULTI_LINE_TEXT', label: 'データ' },
          },
        } as never;
      }
      throw new Error(`Unexpected call: ${method} ${path}`);
    };

    const result = await createTemplateApp({
      name: 'テンプレート管理',
      request,
      sleep: async () => undefined,
    });

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.appId).toBe('123');
      expect(result.fields).toHaveLength(2);
    }
  });

  it('権限エラー時に permission として分類する', async () => {
    const request: KintoneApiRequester = async () => {
      throw { code: 'CB_NO02', message: 'No permission' };
    };

    const result = await createTemplateApp({
      name: 'テンプレート管理',
      request,
      sleep: async () => undefined,
    });

    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.kind).toBe('permission');
    }
  });
});
