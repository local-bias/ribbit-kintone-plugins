import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('safe-bulk-delete plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
  });

  it('最新バージョンの設定をそのまま復元できる', () => {
    const condition = { ...getNewCondition(), memo: 'テスト条件' };
    const input = {
      ...createConfig(),
      conditions: [condition],
    };
    const migrated = migrateConfig(input);
    expect(migrated.conditions[0]?.memo).toBe('テスト条件');
  });
});

describe('safe-bulk-delete 安全側の既定値', () => {
  it('新しい条件はバックアップ必須・件数入力必須・上限なしで始まる', () => {
    const condition = getNewCondition();
    expect(condition.backupRequired).toBe(true);
    expect(condition.countConfirmationRequired).toBe(true);
    expect(condition.maxRecords).toBe(0);
    expect(condition.targetViewsEnabled).toBe(false);
  });

  it('項目が欠けた条件は安全側の既定値で補われ、既存の値は残る', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [{ id: 'abc', memo: '古い条件' }],
    } as never);
    expect(migrated.conditions[0]?.id).toBe('abc');
    expect(migrated.conditions[0]?.memo).toBe('古い条件');
    expect(migrated.conditions[0]?.backupRequired).toBe(true);
    expect(migrated.conditions[0]?.countConfirmationRequired).toBe(true);
  });

  it('条件が読めない設定は新しい設定になる', () => {
    const migrated = migrateConfig({ version: 1 } as never);
    expect(migrated.conditions).toHaveLength(1);
  });
});
