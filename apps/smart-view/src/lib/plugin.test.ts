import { describe, expect, test, vi } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import {
  createConfig,
  getNewCondition,
  getNewJoinCondition,
  migrateConfig,
  validatePluginCondition,
} from './plugin';

describe('migrateConfig: バージョン27', () => {
  test('バージョン26の設定は、検索前のレコードを表示する従来の動作を保つ', () => {
    const { isHiddenUntilSearched: _, joinConditions, ...rest } = getNewCondition();
    const v26Condition = {
      ...rest,
      joinConditions: joinConditions.map(({ isMultipleRowsEnabled: _m, ...j }) => j),
    };
    const config = { version: 26, conditions: [v26Condition] } as AnyPluginConfig;

    const migrated = migrateConfig(config);

    expect(migrated.version).toBe(28);
    expect(migrated.conditions[0]?.isHiddenUntilSearched).toBe(false);
    expect(validatePluginCondition(migrated.conditions[0])).toBe(true);
  });

  test('新規の設定は、検索前のレコードを表示する', () => {
    const config = createConfig();

    expect(config.version).toBe(28);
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

describe('migrateConfig: バージョン28', () => {
  test('バージョン27の設定は、既存の結合設定で1:1動作(isMultipleRowsEnabled: false)を保つ', () => {
    const { joinConditions, ...rest } = getNewCondition();
    const v27Condition = {
      ...rest,
      joinConditions: joinConditions.map(({ isMultipleRowsEnabled: _m, ...j }) => j),
    };
    const config = { version: 27, conditions: [v27Condition] } as AnyPluginConfig;

    const migrated = migrateConfig(config);

    expect(migrated.version).toBe(28);
    expect(migrated.conditions[0]?.joinConditions[0]?.isMultipleRowsEnabled).toBe(false);
    expect(validatePluginCondition(migrated.conditions[0])).toBe(true);
  });

  test('新規の結合設定は既定で1:1動作(isMultipleRowsEnabled: false)となる', () => {
    expect(getNewJoinCondition().isMultipleRowsEnabled).toBe(false);
    expect(createConfig().conditions[0]?.joinConditions[0]?.isMultipleRowsEnabled).toBe(false);
  });
});
