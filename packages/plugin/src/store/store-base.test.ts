import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { loadingAtom } from '@repo/jotai';
import { commonUi, createTranslations, saveAsJson } from '@repo/utils';
import { createStore } from 'jotai';
import type { ChangeEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PluginConfigNotifier } from './notifier';
import { createPluginConfigStoreBase, createSinglePluginConfigStoreBase } from './store-base';

vi.mock('@konomi-app/kintone-utilities', () => ({
  onFileLoad: vi.fn(),
  storePluginConfig: vi.fn(),
}));

vi.mock('@repo/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@repo/utils')>();
  return {
    ...actual,
    saveAsJson: vi.fn(),
  };
});

type TestConfig = {
  version: number;
  common: { title: string };
  conditions: Array<{ id: string; label: string }>;
};

const createDefaultConfig = (): TestConfig => ({
  version: 1,
  common: { title: 'default-title' },
  conditions: [{ id: 'c1', label: 'first' }],
});

describe('createPluginConfigStoreBase', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const buildStore = (options?: {
    initialConfig?: TestConfig;
    beforeSave?: () => void | Promise<void>;
    afterSave?: () => void | Promise<void>;
  }) => {
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });
    const actions = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: () =>
        options?.initialConfig ?? {
          version: 1,
          common: { title: 'saved-title' },
          conditions: [
            { id: 'c1', label: 'A' },
            { id: 'c2', label: 'B' },
          ],
        },
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => ({ ...raw, version: 1 }),
      t,
      pluginName: 'test-plugin',
      notifier,
      beforeSave: options?.beforeSave,
      afterSave: options?.afterSave,
    });
    const store = createStore();
    return { store, actions, notifier, t };
  };

  it('updatePluginConfig は beforeSave → storePluginConfig → afterSave の順に実行し loading を必ず終了する', async () => {
    const order: string[] = [];
    vi.mocked(storePluginConfig).mockImplementation(async () => {
      order.push('store');
    });

    const { store, actions, notifier, t } = buildStore({
      beforeSave: async () => {
        expect(store.get(loadingAtom)).toBe(true);
        order.push('before');
      },
      afterSave: async () => {
        order.push('after');
      },
    });

    await store.set(actions.updatePluginConfig);

    expect(order).toEqual(['before', 'store', 'after']);
    expect(store.get(loadingAtom)).toBe(false);
    expect(storePluginConfig).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }), {
      flatProperties: ['conditions'],
      debug: true,
    });
    expect(notifier.success).toHaveBeenCalledWith(t('common.config.toast.save'), {
      action: undefined,
      isSave: true,
    });
  });

  it('storePluginConfig が失敗しても finally で loading が解除され通知は呼ばれない', async () => {
    vi.mocked(storePluginConfig).mockRejectedValueOnce(new Error('save failed'));
    const { store, actions, notifier } = buildStore();

    await expect(store.set(actions.updatePluginConfig)).rejects.toThrow('save failed');
    expect(store.get(loadingAtom)).toBe(false);
    expect(notifier.success).not.toHaveBeenCalled();
  });

  it('条件削除・設定リセットで selectedConditionId をリセットし通知する', () => {
    const { store, actions, notifier, t } = buildStore();

    store.set(actions.selectedConditionIdAtom, 'c2');
    store.set(actions.handlePluginConditionDeleteAtom);

    expect(store.get(actions.pluginConditionsAtom)).toEqual([{ id: 'c1', label: 'A' }]);
    expect(store.get(actions.selectedConditionIdAtom)).toBeNull();
    expect(notifier.success).toHaveBeenCalledWith(t('common.config.toast.onConditionDelete'));

    store.set(actions.selectedConditionIdAtom, 'c1');
    store.set(actions.handlePluginConfigResetAtom);

    expect(store.get(actions.pluginConfigAtom)).toEqual(createDefaultConfig());
    expect(store.get(actions.selectedConditionIdAtom)).toBeNull();
    expect(notifier.success).toHaveBeenCalledWith(t('common.config.toast.reset'));
  });

  it('インポートは空ファイルを無視し、正常 JSON を反映し、壊れた JSON でエラー通知＋再 throw する', async () => {
    const { store, actions, notifier, t } = buildStore();

    // 空ファイルは無操作
    await store.set(actions.importPluginConfigAtom, {
      target: { files: [] },
    } as unknown as ChangeEvent<HTMLInputElement>);
    expect(onFileLoad).not.toHaveBeenCalled();

    // 正常インポート（旧 version: 0 を読み込み migrateConfig が適用されることを確認）
    const legacyImported: TestConfig = {
      version: 0,
      common: { title: 'imported' },
      conditions: [{ id: 'c9', label: 'Z' }],
    };
    vi.mocked(onFileLoad).mockResolvedValueOnce({
      target: { result: JSON.stringify(legacyImported) },
    } as unknown as ProgressEvent<FileReader>);
    const fakeFile = new File([JSON.stringify(legacyImported)], 'config.json');

    store.set(actions.selectedConditionIdAtom, 'c1');
    await store.set(actions.importPluginConfigAtom, {
      target: { files: [fakeFile] },
    } as unknown as ChangeEvent<HTMLInputElement>);

    expect(store.get(actions.pluginConfigAtom)).toEqual({
      ...legacyImported,
      version: 1,
    });
    expect(store.get(actions.selectedConditionIdAtom)).toBeNull();
    expect(store.get(loadingAtom)).toBe(false);
    expect(notifier.success).toHaveBeenCalledWith(t('common.config.toast.import'));

    // 壊れた JSON
    vi.mocked(onFileLoad).mockResolvedValueOnce({
      target: { result: '{broken' },
    } as unknown as ProgressEvent<FileReader>);
    await expect(
      store.set(actions.importPluginConfigAtom, {
        target: { files: [fakeFile] },
      } as unknown as ChangeEvent<HTMLInputElement>)
    ).rejects.toThrow();
    expect(store.get(loadingAtom)).toBe(false);
    expect(notifier.error).toHaveBeenCalledWith(t('common.config.error.import'));
  });

  it('エクスポートは saveAsJson を呼び出し、失敗時はエラー通知して再 throw する', () => {
    const { store, actions, notifier, t } = buildStore();

    store.set(actions.exportPluginConfigAtom);
    expect(saveAsJson).toHaveBeenCalledWith(
      store.get(actions.pluginConfigAtom),
      'test-plugin-config.json'
    );
    expect(notifier.success).toHaveBeenCalledWith(t('common.config.toast.export'));
    expect(store.get(loadingAtom)).toBe(false);

    vi.mocked(saveAsJson).mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    expect(() => store.set(actions.exportPluginConfigAtom)).toThrow('disk full');
    expect(notifier.error).toHaveBeenCalledWith(t('common.config.error.export'));
    expect(store.get(loadingAtom)).toBe(false);
  });

  it('restorePluginConfig が { config, error } 形式を返す場合は configErrorAtom へ保持しリセットでクリアする', () => {
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });
    const restoreError = new Error('マイグレーション失敗');
    const actions = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: () => ({
        config: createDefaultConfig(),
        error: restoreError,
      }),
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => raw,
      t,
      pluginName: 'test-plugin',
      notifier,
    });
    const store = createStore();

    expect(store.get(actions.pluginConfigAtom)).toEqual(createDefaultConfig());
    expect(store.get(actions.configErrorAtom)).toBe(restoreError);

    store.set(actions.handlePluginConfigResetAtom);
    expect(store.get(actions.configErrorAtom)).toBeNull();
  });

  it('正常な設定 JSON のインポート成功時にも configErrorAtom をクリアする', async () => {
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });
    const restoreError = new Error('マイグレーション失敗');
    const actions = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: () => ({
        config: createDefaultConfig(),
        error: restoreError,
      }),
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => raw,
      t,
      pluginName: 'test-plugin',
      notifier,
    });
    const store = createStore();

    expect(store.get(actions.configErrorAtom)).toBe(restoreError);

    const imported = createDefaultConfig();
    vi.mocked(onFileLoad).mockResolvedValueOnce({
      target: { result: JSON.stringify(imported) },
    } as unknown as ProgressEvent<FileReader>);
    const fakeFile = new File([JSON.stringify(imported)], 'backup.json');

    await store.set(actions.importPluginConfigAtom, {
      target: { files: [fakeFile], value: 'backup.json' },
    } as unknown as ChangeEvent<HTMLInputElement>);

    expect(store.get(actions.configErrorAtom)).toBeNull();
  });

  it('復元エラーが残っている間は保存をブロックし、リセットまたは正常インポート後に保存を許可する', async () => {
    vi.mocked(storePluginConfig).mockResolvedValue(undefined);
    const beforeSave = vi.fn();
    const afterSave = vi.fn();
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });
    const restoreError = new Error('破損データ');
    const actions = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: () => ({
        config: createDefaultConfig(),
        error: restoreError,
      }),
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => raw,
      t,
      pluginName: 'test-plugin',
      notifier,
      beforeSave,
      afterSave,
    });
    const store = createStore();

    // 復元エラー中は beforeSave / storePluginConfig / afterSave を実行せずエラー通知する
    await store.set(actions.updatePluginConfig);
    expect(beforeSave).not.toHaveBeenCalled();
    expect(storePluginConfig).not.toHaveBeenCalled();
    expect(afterSave).not.toHaveBeenCalled();
    expect(notifier.error).toHaveBeenCalledWith(t('common.config.error.restoreSaveBlocked'));

    // 明示的リセット後は保存できる
    store.set(actions.handlePluginConfigResetAtom);
    expect(store.get(actions.configErrorAtom)).toBeNull();
    await store.set(actions.updatePluginConfig);
    expect(beforeSave).toHaveBeenCalledTimes(1);
    expect(storePluginConfig).toHaveBeenCalledTimes(1);
    expect(afterSave).toHaveBeenCalledTimes(1);

    // 正常インポート後にもエラーが解除され保存できる
    store.set(actions.configErrorAtom, restoreError);
    vi.mocked(onFileLoad).mockResolvedValueOnce({
      target: { result: JSON.stringify(createDefaultConfig()) },
    } as unknown as ProgressEvent<FileReader>);
    await store.set(actions.importPluginConfigAtom, {
      target: {
        files: [new File([JSON.stringify(createDefaultConfig())], 'ok.json')],
        value: 'ok.json',
      },
    } as unknown as ChangeEvent<HTMLInputElement>);
    expect(store.get(actions.configErrorAtom)).toBeNull();
    await store.set(actions.updatePluginConfig);
    expect(storePluginConfig).toHaveBeenCalledTimes(2);
  });

  it('beforeSave / afterSave が skipSuccessNotification: true を返すと既定の成功通知をスキップする', async () => {
    vi.mocked(storePluginConfig).mockResolvedValue(undefined);
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });

    const actionsBefore = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: createDefaultConfig,
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => raw,
      t,
      pluginName: 'test-plugin',
      notifier,
      beforeSave: async () => ({ skipSuccessNotification: true }),
    });
    const store = createStore();
    await store.set(actionsBefore.updatePluginConfig);

    const actionsAfter = createPluginConfigStoreBase<TestConfig, TestConfig>({
      restorePluginConfig: createDefaultConfig,
      createConfig: createDefaultConfig,
      migrateConfig: (raw) => raw,
      t,
      pluginName: 'test-plugin',
      notifier,
      afterSave: async () => ({ skipSuccessNotification: true }),
    });
    await store.set(actionsAfter.updatePluginConfig);

    expect(storePluginConfig).toHaveBeenCalledTimes(2);
    expect(notifier.success).not.toHaveBeenCalled();
  });

  it('beforeExport でエクスポート直前に設定を変換でき、インポート後は input.value をクリアする', async () => {
    const notifier: PluginConfigNotifier = {
      success: vi.fn(),
      error: vi.fn(),
    };
    const t = createTranslations({ ui: commonUi, lang: 'ja' });
    const actions = createSinglePluginConfigStoreBase<{ ignoreFields: string[] }>({
      restorePluginConfig: () => ({ ignoreFields: ['a', ''] }),
      createConfig: () => ({ ignoreFields: [''] }),
      migrateConfig: (raw) => raw as { ignoreFields: string[] },
      t,
      pluginName: 'single-plugin',
      notifier,
      beforeExport: (cfg) => ({
        ignoreFields: cfg.ignoreFields.filter(Boolean),
      }),
    });
    const store = createStore();

    store.set(actions.exportPluginConfigAtom);
    expect(saveAsJson).toHaveBeenCalledWith({ ignoreFields: ['a'] }, 'single-plugin-config.json');

    const target = {
      files: [new File([JSON.stringify({ ignoreFields: ['x'] })], 'config.json')],
      value: 'C:\\fakepath\\config.json',
    };
    vi.mocked(onFileLoad).mockResolvedValueOnce({
      target: { result: JSON.stringify({ ignoreFields: ['x'] }) },
    } as unknown as ProgressEvent<FileReader>);

    await store.set(actions.importPluginConfigAtom, {
      target,
    } as unknown as ChangeEvent<HTMLInputElement>);

    expect(store.get(actions.pluginConfigAtom)).toEqual({ ignoreFields: ['x'] });
    expect(target.value).toBe('');
  });
});
