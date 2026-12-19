import { createStore } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginConfig } from '@/schema/plugin-config';

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    storePluginConfig: vi.fn(async () => {}),
    restorePluginConfig: vi.fn(() => null),
  };
});

import { storePluginConfig } from '@konomi-app/kintone-utilities';
import {
  cancelFullDeleteConfirmationAtom,
  configErrorAtom,
  confirmFullDeleteSaveAtom,
  handlePluginConfigResetAtom,
  importPluginConfigFromTextAtom,
  pendingFullDeleteConfirmationAtom,
  persistedProxyTargetsAtom,
  pluginConfigAtom,
  secretDraftsAtom,
  updatePluginConfig,
} from './plugin';

describe('config/states/plugin インポート・全削除確認・保存フロー', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    kintone.plugin.app.getProxyConfig = vi.fn(
      () => null
    ) as unknown as typeof kintone.plugin.app.getProxyConfig;
    kintone.plugin.app.setProxyConfig = vi.fn((_url, _method, _headers, _data, callback) => {
      callback?.();
    }) as unknown as typeof kintone.plugin.app.setProxyConfig;
  });

  it('不正な JSON・別プラグイン設定・conditions: []・重複 ID のインポートは失敗し既存設定とドラフトを維持する', () => {
    const store = createStore();
    const existingConfig: PluginConfig = {
      version: 1,
      conditions: [
        {
          id: 'existing-1',
          profileKey: 'openai',
          memo: 'keep me',
          enabled: true,
          urlPrefix: 'https://api.openai.com/v1',
          methods: ['POST'],
          secretHeaderNames: ['Authorization'],
          secretDataKeys: [],
        },
      ],
    };
    const existingDrafts = {
      'existing-1': {
        headers: [{ id: 'h1', key: 'Authorization', value: '', persistedKey: 'Authorization' }],
        data: [],
      },
    };

    store.set(pluginConfigAtom, existingConfig);
    store.set(secretDraftsAtom, existingDrafts);

    const invalidInputs = [
      'not-json',
      JSON.stringify({ version: 1, otherPluginKey: true }),
      JSON.stringify({ version: 1, conditions: [] }),
      JSON.stringify({
        version: 1,
        conditions: [
          { ...existingConfig.conditions[0], id: 'dup' },
          { ...existingConfig.conditions[0], id: 'dup', profileKey: 'stripe' },
        ],
      }),
    ];

    for (const raw of invalidInputs) {
      expect(() => store.set(importPluginConfigFromTextAtom, raw)).toThrow();
      expect(store.get(pluginConfigAtom)).toEqual(existingConfig);
      expect(store.get(secretDraftsAtom)).toEqual(existingDrafts);
    }
  });

  it('有効な設定インポート時は ID を再発行し、未保存ドラフトを各新規 ID へ独立して紐付ける', () => {
    const store = createStore();
    const exportedJson = JSON.stringify({
      version: 1,
      conditions: [
        {
          id: 'old-id-1',
          profileKey: 'api-a',
          memo: '',
          enabled: true,
          urlPrefix: 'https://a.example.com/v1',
          methods: ['GET'],
          secretHeaderNames: ['Authorization'],
          secretDataKeys: [],
        },
        {
          id: 'old-id-2',
          profileKey: 'api-b',
          memo: '',
          enabled: true,
          urlPrefix: 'https://b.example.com/v1',
          methods: ['POST'],
          secretHeaderNames: ['X-API-Key'],
          secretDataKeys: ['token'],
        },
      ],
    });

    store.set(importPluginConfigFromTextAtom, exportedJson);

    const imported = store.get(pluginConfigAtom);
    expect(imported.conditions).toHaveLength(2);
    const idA = imported.conditions[0]?.id ?? '';
    const idB = imported.conditions[1]?.id ?? '';
    expect(idA).not.toBe('old-id-1');
    expect(idB).not.toBe('old-id-2');
    expect(idA).not.toBe(idB);

    const drafts = store.get(secretDraftsAtom);
    expect(drafts[idA]?.headers[0]).toMatchObject({
      key: 'Authorization',
      value: '',
      persistedKey: null,
    });
    expect(drafts[idB]?.headers[0]).toMatchObject({
      key: 'X-API-Key',
      value: '',
      persistedKey: null,
    });
    expect(drafts[idB]?.data[0]).toMatchObject({
      key: 'token',
      value: '',
      persistedKey: null,
    });
  });

  it('既存シークレットの全削除となる保存は明示確認待ちで保留され、承認後にのみ実行される', async () => {
    const store = createStore();
    store.set(persistedProxyTargetsAtom, [
      {
        conditionId: 'old-1',
        urlPrefix: 'https://api.example.com/v1',
        methods: ['GET', 'POST'],
      },
    ]);
    store.set(pluginConfigAtom, {
      version: 1,
      conditions: [
        {
          id: 'empty-1',
          profileKey: '',
          memo: '',
          enabled: true,
          urlPrefix: '',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
    });
    store.set(secretDraftsAtom, {});

    // 1回目: 確認待ちに入り、まだ保存・削除は走らない
    await store.set(updatePluginConfig);
    expect(store.get(pendingFullDeleteConfirmationAtom)).toEqual({ deletionCount: 2 });
    expect(kintone.plugin.app.setProxyConfig).not.toHaveBeenCalled();
    expect(storePluginConfig).not.toHaveBeenCalled();

    // キャンセルで確認待ち解除
    store.set(cancelFullDeleteConfirmationAtom);
    expect(store.get(pendingFullDeleteConfirmationAtom)).toBeNull();

    // 再度保存 → 承認して実行
    await store.set(updatePluginConfig);
    expect(store.get(pendingFullDeleteConfirmationAtom)).toEqual({ deletionCount: 2 });

    await store.set(confirmFullDeleteSaveAtom);
    expect(store.get(pendingFullDeleteConfirmationAtom)).toBeNull();
    expect(kintone.plugin.app.setProxyConfig).toHaveBeenCalledTimes(2);
    expect(storePluginConfig).toHaveBeenCalledTimes(1);
    expect(store.get(persistedProxyTargetsAtom)).toEqual([]);
  });

  it('復元エラーが残っている間は保存をブロックし、明示リセット後に保存を許可する', async () => {
    const store = createStore();
    store.set(persistedProxyTargetsAtom, []);
    store.set(configErrorAtom, new Error('破損した設定'));

    await store.set(updatePluginConfig);
    expect(kintone.plugin.app.setProxyConfig).not.toHaveBeenCalled();
    expect(storePluginConfig).not.toHaveBeenCalled();

    store.set(handlePluginConfigResetAtom);
    expect(store.get(configErrorAtom)).toBeNull();

    await store.set(updatePluginConfig);
    expect(storePluginConfig).toHaveBeenCalledTimes(1);
  });
});
