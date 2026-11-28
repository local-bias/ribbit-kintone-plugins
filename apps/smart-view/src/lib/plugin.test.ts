import { describe, expect, test, vi } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import { createConfig, getNewCondition, migrateConfig, validatePluginCondition } from './plugin';

describe('migrateConfig: バージョン27', () => {
  test('バージョン26の設定は、検索前のレコードを表示する従来の動作を保つ', () => {
    const { isHiddenUntilSearched: _, ...v26Condition } = getNewCondition();
    const config = { version: 26, conditions: [v26Condition] } as AnyPluginConfig;

    const migrated = migrateConfig(config);

    expect(migrated.version).toBe(27);
    expect(migrated.conditions[0]?.isHiddenUntilSearched).toBe(false);
    expect(validatePluginCondition(migrated.conditions[0])).toBe(true);
  });

  test('新規の設定は、検索前のレコードを表示する', () => {
    const config = createConfig();

    expect(config.version).toBe(27);
    expect(config.conditions[0]?.isHiddenUntilSearched).toBe(false);
  });

  test('移行失敗時のメッセージと元のエラーを保持する', () => {
    const cause = new Error('設定を読み込めません');
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        migrateConfig({
          version: 26,
          get conditions(): never {
            throw cause;
          },
        })
      ).toThrow(
        expect.objectContaining({
          message: 'プラグイン設定のマイグレーションに失敗しました: 設定を読み込めません',
          cause: expect.toSatisfy((originalError) => originalError === cause),
        })
      );
    } finally {
      logError.mockRestore();
    }
  });
});
