import { beforeEach, describe, expect, it, vi } from 'vitest';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import { createConfig, isPluginConditionMet, migrateConfig, restorePluginConfig } from './plugin';

describe('theme plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('createConfig / isPluginConditionMet が V2 設定を正しく検証する', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({})).toBe(false);
  });

  it('migrateConfig が V1 → V2 変換と V2 維持を行う', () => {
    const migrated = migrateConfig({ version: 1, conditions: [{}] } as never);
    expect(migrated.version).toBe(2);
    expect(migrated.common).toEqual({});
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();

    const v2 = createConfig();
    expect(migrateConfig(v2)).toBe(v2);
  });

  it('restorePluginConfig が未保存時に V2 既定設定を返す', () => {
    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(2);
  });
});
