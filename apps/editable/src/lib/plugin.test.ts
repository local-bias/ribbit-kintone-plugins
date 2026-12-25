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

describe('editable plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('createConfig / isPluginConditionMet / isUsagePluginConditionMet が期待通り動作する', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({})).toBe(false);
    expect(isUsagePluginConditionMet(getNewCondition())).toBe(false);
    expect(
      isUsagePluginConditionMet({
        ...getNewCondition(),
        targetField: 'field_a',
      })
    ).toBe(true);
  });

  it('migrateConfig が V1 を V2 へ変換し、conditions 欠落時は既定設定を返す', () => {
    const migrated = migrateConfig({
      version: 1,
      conditions: [
        {
          targetField: 'field_a',
          rules: [
            {
              type: 'equal',
              field: 'status',
              value: '完了',
              editable: false,
              connector: 'and',
            },
          ],
        },
      ],
    } as never);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.targetField).toBe('field_a');

    expect(migrateConfig({} as never).version).toBe(2);
    expect(migrateConfig({ conditions: [] } as never).version).toBe(2);

    // 既存挙動（維持対象）: version undefined で id なし条件は LatestPluginConditionSchema で除外される
    const dropped = migrateConfig({
      conditions: [
        {
          targetField: 'field_legacy',
          rules: [],
        },
      ],
    } as never);
    expect(dropped.version).toBe(2);
    expect(dropped.conditions).toHaveLength(0);
  });

  it('restorePluginConfig が未保存時に既定設定を返す', () => {
    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(2);
  });
});
