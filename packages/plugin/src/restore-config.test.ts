import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRestorePluginConfig } from './restore-config';

vi.mock('@konomi-app/kintone-utilities', () => ({
  restorePluginConfig: vi.fn(),
}));

type V1Config = { version: 1; value: string };
type V2Config = { version: 2; value: string; migrated?: boolean };

describe('createRestorePluginConfig', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  const createConfig = (): V2Config => ({ version: 2, value: 'default' });
  const migrateConfig = (raw: V1Config): V2Config => ({
    version: 2,
    value: raw.value,
    migrated: true,
  });

  it('保存済み設定があれば migrateConfig を適用して返す', () => {
    vi.mocked(primitiveRestore).mockReturnValue({ version: 1, value: 'saved' });

    const restore = createRestorePluginConfig<V1Config, V2Config>({
      pluginId: 'pid-1',
      createConfig,
      migrateConfig,
      debug: true,
    });

    const result = restore();
    expect(primitiveRestore).toHaveBeenCalledWith('pid-1', { debug: true });
    expect(result).toEqual({
      config: { version: 2, value: 'saved', migrated: true },
    });
  });

  it('保存済み設定が存在しない場合は警告を出してデフォルト設定を返す', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(primitiveRestore).mockReturnValue(null);

    const restore = createRestorePluginConfig<V1Config, V2Config>({
      pluginId: 'pid-2',
      createConfig,
      migrateConfig,
      messages: { notFound: () => '設定なし' },
    });

    const result = restore();
    expect(primitiveRestore).toHaveBeenCalledWith('pid-2');
    expect(result).toEqual({ config: { version: 2, value: 'default' } });
    expect(warnSpy).toHaveBeenCalledWith('⚠️ 設定なし');
  });

  it('Error 例外および非 Error 例外のどちらでもデフォルト設定と正規化済み Error を返す', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const originalError = new Error('corrupted');
    vi.mocked(primitiveRestore).mockImplementationOnce(() => {
      throw originalError;
    });

    const restore = createRestorePluginConfig<V1Config, V2Config>({
      pluginId: 'pid-3',
      createConfig,
      migrateConfig,
      messages: {
        restoreError: () => '復元エラー',
        restoreFailed: () => '復元失敗',
      },
    });

    const r1 = restore();
    expect(r1.config).toEqual({ version: 2, value: 'default' });
    expect(r1.error).toBe(originalError);
    expect(errorSpy).toHaveBeenCalledWith('❌ 復元エラー', originalError);

    vi.mocked(primitiveRestore).mockImplementationOnce(() => {
      throw 'raw string failure';
    });
    const r2 = restore();
    expect(r2.config).toEqual({ version: 2, value: 'default' });
    expect(r2.error).toBeInstanceOf(Error);
    expect(r2.error?.message).toBe('復元失敗: raw string failure');
  });
});
