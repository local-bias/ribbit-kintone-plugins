import { describe, expect, it } from 'vitest';
import {
  AUTO_SAVE_INTERVAL_MAX_SEC,
  AUTO_SAVE_INTERVAL_MIN_SEC,
  createConfig,
  DEFAULT_AUTO_SAVE_INTERVAL_SEC,
  DEFAULT_MAX_DRAFTS,
  DEFAULT_RETENTION_DAYS,
  LatestPluginConfigSchema,
  MAX_DRAFTS_MAX,
  MAX_DRAFTS_MIN,
  migrateConfig,
  RETENTION_DAYS_MAX,
  RETENTION_DAYS_MIN,
} from './plugin-config';

describe('plugin-config schema', () => {
  it('createConfig() が有効なデフォルト設定を返す', () => {
    const config = createConfig();
    const parsed = LatestPluginConfigSchema.safeParse(config);
    expect(parsed.success).toBe(true);
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]).toMatchObject({
      enableOnCreate: true,
      enableOnEdit: true,
      enableOnMobile: true,
      reuseMode: 'ignore',
      autoSaveIntervalSeconds: DEFAULT_AUTO_SAVE_INTERVAL_SEC,
      enableDebounceSave: true,
      enableVisibilitySave: true,
      fieldScopeMode: 'exclude',
      targetFieldCodes: [],
      enableLookupRefresh: true,
      restoreMode: 'banner',
      retentionDays: DEFAULT_RETENTION_DAYS,
      maxDraftsPerApp: DEFAULT_MAX_DRAFTS,
      showStatusBar: true,
      showIndexBadge: true,
    });
  });

  it('最新スキーマ準拠の設定はそのまま返される', () => {
    const original = createConfig();
    const condition = original.conditions[0];
    if (!condition) {
      throw new Error('condition is missing');
    }
    condition.restoreMode = 'dialog';
    condition.targetFieldCodes = ['secret_note', 'password'];

    const migrated = migrateConfig(original);
    expect(migrated).toEqual(original);
  });

  it('部分欠損や境界外の数値を持つ設定をデフォルト補完・クランプして復元する', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [
        {
          id: 'cond-1',
          enableOnCreate: false,
          autoSaveIntervalSeconds: 1,
          retentionDays: 999,
          maxDraftsPerApp: 1,
          targetFieldCodes: [' field_a ', '', 'field_a', 'field_b'],
        },
      ],
    });

    const condition = migrated.conditions[0];
    expect(condition).toBeDefined();
    expect(condition?.id).toBe('cond-1');
    expect(condition?.enableOnCreate).toBe(false);
    expect(condition?.enableOnEdit).toBe(true);
    expect(condition?.autoSaveIntervalSeconds).toBe(AUTO_SAVE_INTERVAL_MIN_SEC);
    expect(condition?.retentionDays).toBe(RETENTION_DAYS_MAX);
    expect(condition?.maxDraftsPerApp).toBe(MAX_DRAFTS_MIN);
    expect(condition?.targetFieldCodes).toEqual(['field_a', 'field_b']);
  });

  it('上限超過の数値を最大値へクランプする', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [
        {
          id: 'cond-max',
          autoSaveIntervalSeconds: 9999,
          retentionDays: 0,
          maxDraftsPerApp: 9999,
        },
      ],
    });

    const condition = migrated.conditions[0];
    expect(condition?.autoSaveIntervalSeconds).toBe(AUTO_SAVE_INTERVAL_MAX_SEC);
    expect(condition?.retentionDays).toBe(RETENTION_DAYS_MIN);
    expect(condition?.maxDraftsPerApp).toBe(MAX_DRAFTS_MAX);
  });

  it('壊れた設定入力はデフォルト設定へフォールバックする', () => {
    const migrated = migrateConfig({ version: 999 } as unknown as Parameters<
      typeof migrateConfig
    >[0]);
    expect(LatestPluginConfigSchema.safeParse(migrated).success).toBe(true);
    expect(migrated.conditions).toHaveLength(1);
  });
});
