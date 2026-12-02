import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { loadingAtom } from '@repo/jotai';
import { commonUi, saveAsJson, useTranslations } from '@repo/utils';
import { createStore } from 'jotai';
import type { ChangeEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PluginConfigNotifier } from './notifier';
import { createPluginConfigStoreBase } from './store-base';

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
    const t = useTranslations({ ui: commonUi, lang: 'ja' });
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
});
