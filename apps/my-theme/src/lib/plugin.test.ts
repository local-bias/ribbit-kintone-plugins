import { beforeEach, describe, expect, it, vi } from 'vitest';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import {
  createConfig,
  getConditionField,
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
  restorePluginConfig,
} from './plugin';

describe('my-theme plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('createConfig / 判定関数 / getConditionField が期待通り動作する', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({})).toBe(false);
    expect(isUsagePluginConditionMet(getNewCondition())).toBe(false);
    expect(isUsagePluginConditionMet({ ...getNewCondition(), memo: 'custom' })).toBe(true);
    expect(
      getConditionField(config, { conditionIndex: 99, key: 'memo', defaultValue: 'fallback' })
    ).toBe('fallback');
  });

  it('migrateConfig と restorePluginConfig が version 未指定と未保存を処理する', () => {
    const base = createConfig();
    const migrated = migrateConfig({ common: base.common, conditions: base.conditions } as never);
    expect(migrated.version).toBe(1);

    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(1);
  });
});
