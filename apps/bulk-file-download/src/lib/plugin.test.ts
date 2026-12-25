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
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
  restorePluginConfig,
} from './plugin';

describe('bulk-file-download plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('createConfig / isPluginConditionMet / isUsagePluginConditionMet が期待通り動作する', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({})).toBe(false);
    expect(isUsagePluginConditionMet(getNewCondition())).toBe(false);
    expect(
      isUsagePluginConditionMet({
        ...getNewCondition(),
        fieldCodes: ['attachment'],
      })
    ).toBe(true);
  });

  it('migrateConfig と restorePluginConfig が未保存・version未指定・例外を安全に扱う', () => {
    const base = createConfig();
    const migrated = migrateConfig({
      common: base.common,
      conditions: base.conditions,
    } as never);
    expect(migrated.version).toBe(1);
    expect(migrated.conditions).toEqual(base.conditions);

    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(1);

    primitiveRestoreMock.mockImplementationOnce(() => {
      throw new Error('corrupt');
    });
    const fallback = restorePluginConfig();
    expect(fallback.config.version).toBe(1);
    expect(fallback.error).toBeInstanceOf(Error);
  });
});
