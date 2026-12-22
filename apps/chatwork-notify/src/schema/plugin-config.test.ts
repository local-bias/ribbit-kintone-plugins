import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('chatwork-notify plugin-config', () => {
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

describe('chatwork-notify 既定値とマイグレーション', () => {
  it('新しい条件は追加時に通知、宛先なし、リンク付き', () => {
    const condition = getNewCondition();
    expect(condition.triggers.create).toBe(true);
    expect(condition.roomId).toBe('');
    expect(condition.mentionAll).toBe(false);
    expect(condition.includeRecordLink).toBe(true);
  });

  it('項目が欠けた条件は既定値で補われ、既存の値は残る', () => {
    const migrated = migrateConfig({
      version: 1,
      common: { memo: '共通' },
      conditions: [{ id: 'abc', memo: '古い', roomId: '123' }],
    } as never);
    expect(migrated.common.memo).toBe('共通');
    expect(migrated.conditions[0]?.roomId).toBe('123');
    expect(migrated.conditions[0]?.triggers.create).toBe(true);
  });
});
