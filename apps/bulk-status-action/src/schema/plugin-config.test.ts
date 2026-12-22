import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('bulk-status-action plugin-config', () => {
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

describe('bulk-status-action 既定値', () => {
  it('新しい条件は件数入力必須・上限なし・アクション制限なしで始まる', () => {
    const condition = getNewCondition();
    expect(condition.countConfirmationRequired).toBe(true);
    expect(condition.maxRecords).toBe(0);
    expect(condition.allowedActionsEnabled).toBe(false);
    expect(condition.targetViewsEnabled).toBe(false);
  });

  it('項目が欠けた条件は既定値で補われ、既存の値は残る', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [{ id: 'abc', memo: '古い条件' }],
    } as never);
    expect(migrated.conditions[0]?.id).toBe('abc');
    expect(migrated.conditions[0]?.memo).toBe('古い条件');
    expect(migrated.conditions[0]?.countConfirmationRequired).toBe(true);
  });
});
