import { createStore } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfig } from '@/schema/plugin-config';

const mocks = vi.hoisted(() => ({
  getAllApps: vi.fn(),
  getFormFields: vi.fn(),
  createTemplateApp: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    getAllApps: mocks.getAllApps,
    getFormFields: mocks.getFormFields,
  };
});

vi.mock('@repo/design-system', () => ({
  rbToast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
    info: mocks.toastInfo,
  },
  createDesignSystemNotifier: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}));

vi.mock('@/lib/global', () => ({
  GUEST_SPACE_ID: undefined,
  isDev: false,
  LANGUAGE: 'ja',
  PLUGIN_ID: 'test-plugin',
}));

vi.mock('@/lib/plugin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/plugin')>();
  return {
    ...actual,
    restorePluginConfig: () => ({ config: createConfig(), error: null }),
  };
});

vi.mock('@/lib/template-app-provisioner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/template-app-provisioner')>();
  return {
    ...actual,
    createTemplateApp: mocks.createTemplateApp,
  };
});

import {
  allAppsRefreshCountAtom,
  templateAppFieldsRefreshCountAtom,
  templateListRefreshCountAtom,
} from './kintone';
import { handlePluginConfigResetAtom, pluginConfigAtom, templateAppConfigAtom } from './plugin';
import {
  createdTemplateAppAtom,
  provisioningTemplateAppAtom,
  provisionTemplateAppAtom,
  provisionTemplateAppErrorAtom,
  selectTemplateAppWithAutoMapAtom,
} from './template-app-actions';

const createInitializedStore = () => {
  const store = createStore();
  store.set(pluginConfigAtom, createConfig());
  return store;
};

describe('template-app-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provisionTemplateAppAtom は成功時に設定反映・各種カウンタ更新・作成済み情報を記録する', async () => {
    const store = createInitializedStore();
    mocks.createTemplateApp.mockResolvedValue({
      status: 'ok',
      appId: '77',
      spaceId: '',
      fields: [
        { code: 'template_name', label: 'テンプレート名', type: 'SINGLE_LINE_TEXT' },
        { code: 'template_json', label: 'テンプレート定義JSON', type: 'MULTI_LINE_TEXT' },
        { code: 'base_pdf', label: 'ベースPDF', type: 'FILE' },
        { code: 'continuation_pdf', label: '続紙PDF', type: 'FILE' },
        { code: 'custom_font', label: 'カスタムフォント', type: 'FILE' },
      ],
    });

    const ok = await store.set(provisionTemplateAppAtom, { name: ' 帳票テンプレート管理 ' });

    expect(ok).toBe(true);
    expect(store.get(provisioningTemplateAppAtom)).toBe(false);
    expect(store.get(provisionTemplateAppErrorAtom)).toBeNull();
    expect(store.get(templateAppConfigAtom)).toEqual({
      appId: '77',
      nameFieldCode: 'template_name',
      schemaFieldCode: 'template_json',
      basePdfFieldCode: 'base_pdf',
      continuationPdfFieldCode: 'continuation_pdf',
      fontFieldCode: 'custom_font',
    });
    expect(store.get(createdTemplateAppAtom)).toEqual({
      appId: '77',
      spaceId: '',
      name: '帳票テンプレート管理',
    });
    expect(store.get(allAppsRefreshCountAtom)).toBe(1);
    expect(store.get(templateAppFieldsRefreshCountAtom)).toBe(1);
    expect(store.get(templateListRefreshCountAtom)).toBe(1);
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('provisionTemplateAppAtom は失敗時にエラー状態を設定しトースト通知して false を返す', async () => {
    const store = createInitializedStore();
    mocks.createTemplateApp.mockResolvedValue({
      status: 'error',
      error: { kind: 'permission', detail: 'CB_NO02: 権限がありません。' },
    });

    const ok = await store.set(provisionTemplateAppAtom, { name: '帳票テンプレート管理' });

    expect(ok).toBe(false);
    expect(store.get(provisioningTemplateAppAtom)).toBe(false);
    expect(store.get(provisionTemplateAppErrorAtom)).toContain('CB_NO02');
    expect(store.get(createdTemplateAppAtom)).toBeNull();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('selectTemplateAppWithAutoMapAtom は標準フィールドを持つ既存アプリ選択時に自動で割り当てる', async () => {
    const store = createInitializedStore();
    mocks.getFormFields.mockResolvedValue({
      properties: {
        template_name: { code: 'template_name', label: 'テンプレート名', type: 'SINGLE_LINE_TEXT' },
        template_json: { code: 'template_json', label: '定義JSON', type: 'MULTI_LINE_TEXT' },
        base_pdf: { code: 'base_pdf', label: 'ベースPDF', type: 'FILE' },
      },
    });

    await store.set(selectTemplateAppWithAutoMapAtom, '45');

    expect(store.get(templateAppConfigAtom)).toEqual({
      appId: '45',
      nameFieldCode: 'template_name',
      schemaFieldCode: 'template_json',
      basePdfFieldCode: 'base_pdf',
      continuationPdfFieldCode: '',
      fontFieldCode: '',
    });
    expect(mocks.toastInfo).toHaveBeenCalledTimes(1);
  });

  it('selectTemplateAppWithAutoMapAtom の古い非同期応答は新しいアプリ作成結果を上書きしない', async () => {
    const store = createInitializedStore();
    let resolveStaleFields!: (value: { properties: Record<string, unknown> }) => void;
    mocks.getFormFields.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveStaleFields = resolve;
      })
    );
    mocks.createTemplateApp.mockResolvedValue({
      status: 'ok',
      appId: '88',
      spaceId: '',
      fields: [
        { code: 'template_name', label: 'テンプレート名', type: 'SINGLE_LINE_TEXT' },
        { code: 'template_json', label: '定義JSON', type: 'MULTI_LINE_TEXT' },
      ],
    });

    const selectPromise = store.set(selectTemplateAppWithAutoMapAtom, '10');
    const provisionOk = await store.set(provisionTemplateAppAtom, { name: '新規管理アプリ' });
    expect(provisionOk).toBe(true);

    resolveStaleFields({
      properties: {
        template_name: { code: 'template_name', label: '旧', type: 'SINGLE_LINE_TEXT' },
        base_pdf: { code: 'base_pdf', label: '旧PDF', type: 'FILE' },
      },
    });
    await selectPromise;

    expect(store.get(templateAppConfigAtom)).toEqual({
      appId: '88',
      nameFieldCode: 'template_name',
      schemaFieldCode: 'template_json',
      basePdfFieldCode: '',
      continuationPdfFieldCode: '',
      fontFieldCode: '',
    });
  });

  it('provisionTemplateAppAtom は作成進行中の二重実行を防ぎ、作成中は selectTemplateAppWithAutoMapAtom も無視する', async () => {
    const store = createInitializedStore();
    let resolveCreate!: (value: unknown) => void;
    mocks.createTemplateApp.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );

    const firstPromise = store.set(provisionTemplateAppAtom, { name: '管理アプリ' });
    expect(store.get(provisioningTemplateAppAtom)).toBe(true);

    const duplicateOk = await store.set(provisionTemplateAppAtom, { name: '二重呼び出し' });
    expect(duplicateOk).toBe(false);
    expect(mocks.createTemplateApp).toHaveBeenCalledTimes(1);

    await store.set(selectTemplateAppWithAutoMapAtom, '99');
    expect(store.get(templateAppConfigAtom).appId).toBe('');

    resolveCreate({ status: 'ok', appId: '70', spaceId: '', fields: [] });
    expect(await firstPromise).toBe(true);
    expect(store.get(templateAppConfigAtom).appId).toBe('70');
  });

  it('作成途中のアプリIDを含むエラーでは案内文を含めて整形し、設定リセットで作成通知・エラーをクリアする', async () => {
    const store = createInitializedStore();
    mocks.createTemplateApp.mockResolvedValueOnce({
      status: 'error',
      error: { kind: 'deploy-failed', detail: 'FAIL', createdAppId: '501' },
    });

    const ok = await store.set(provisionTemplateAppAtom, { name: '失敗アプリ' });
    expect(ok).toBe(false);
    expect(store.get(provisionTemplateAppErrorAtom)).toContain('501');
    expect(store.get(provisionTemplateAppErrorAtom)).toContain('FAIL');

    store.set(createdTemplateAppAtom, { appId: '501', spaceId: '', name: '失敗アプリ' });
    store.set(handlePluginConfigResetAtom);
    expect(store.get(provisionTemplateAppErrorAtom)).toBeNull();
    expect(store.get(createdTemplateAppAtom)).toBeNull();
  });

  it('selectTemplateAppWithAutoMapAtom は別アプリ選択・空選択で createdTemplateAppAtom をクリアし、フィールド取得失敗時も安全終了する', async () => {
    const store = createInitializedStore();
    store.set(createdTemplateAppAtom, { appId: '77', spaceId: '', name: '作成済み' });
    mocks.getFormFields.mockRejectedValueOnce(new Error('network error'));

    await store.set(selectTemplateAppWithAutoMapAtom, '88');
    expect(store.get(createdTemplateAppAtom)).toBeNull();
    expect(store.get(templateAppConfigAtom).appId).toBe('88');
    expect(mocks.toastInfo).not.toHaveBeenCalled();

    await store.set(selectTemplateAppWithAutoMapAtom, '');
    expect(store.get(templateAppConfigAtom).appId).toBe('');
  });
});
