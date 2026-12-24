import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('auto-numbering plugin-config', () => {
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
      conditions: [{ id: 'a', memo: '請求書', fieldCode: '請求番号', template: 'INV-{seq}' }],
    } as never);
    expect(migrated.conditions[0]).toMatchObject({
      id: 'a',
      fieldCode: '請求番号',
      template: 'INV-{seq}',
      digits: 4,
      reset: 'year',
      fiscalStartMonth: 4,
      lockField: true,
      showBulkButton: true,
    });
  });
});
