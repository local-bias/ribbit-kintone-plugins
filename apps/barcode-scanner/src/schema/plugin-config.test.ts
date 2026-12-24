import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('barcode-scanner plugin-config', () => {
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

describe('migrateConfig の欠けた項目の補完', () => {
  it('項目が欠けた条件は既定値で埋める', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [{ id: 'a', memo: '在庫', mode: 'search', searchFieldCode: '品番' }],
    } as never);
    expect(migrated.conditions[0]).toMatchObject({
      id: 'a',
      memo: '在庫',
      mode: 'search',
      searchFieldCode: '品番',
      codeKind: 'all',
      allowManualInput: true,
      createWhenNotFound: true,
    });
  });

  it('読めない設定は初期設定に戻す', () => {
    const migrated = migrateConfig({ version: 1, conditions: 'x' } as never);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.mode).toBe('input');
  });
});
