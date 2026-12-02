import { describe, expect, it } from 'vitest';
import {
  createConfig,
  getConditionField,
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
} from './plugin';

describe('uid plugin config', () => {
  it('createConfig / getNewCondition は最新スキーマに適合し、version 未指定も v1 へ正規化される', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({ invalid: true })).toBe(false);

    const migrated = migrateConfig({
      conditions: config.conditions,
      common: {},
    } as unknown as Parameters<typeof migrateConfig>[0]);
    expect(migrated.version).toBe(1);
  });

  it('isUsagePluginConditionMet と getConditionField が期待通り動作する', () => {
    const cond = getNewCondition();
    expect(isUsagePluginConditionMet(cond)).toBe(false);
    expect(isUsagePluginConditionMet({ ...cond, fieldCode: 'uid_field' })).toBe(true);

    const config = createConfig();
    if (config.conditions[0]) {
      config.conditions[0].fieldCode = 'record_uid';
    }
    expect(
      getConditionField(config, { conditionIndex: 0, key: 'fieldCode', defaultValue: 'fallback' })
    ).toBe('record_uid');
    expect(
      getConditionField(config, { conditionIndex: 9, key: 'fieldCode', defaultValue: 'fallback' })
    ).toBe('fallback');
  });
});
