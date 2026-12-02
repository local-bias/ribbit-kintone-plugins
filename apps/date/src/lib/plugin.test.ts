import { describe, expect, it } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import { createConfig, isPluginConditionMet, migrateConfig } from './plugin';

describe('date plugin config & migration', () => {
  it('createConfig は v3 設定を生成しスキーマ検証を通過する', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.conditions).toHaveLength(1);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
  });

  it('version 未指定および v1 設定を v3 へ連鎖マイグレーションし id と一括更新設定を補完する', () => {
    const v1Condition = {
      targetFieldCode: 'due_date',
      isTargetFieldDisabled: true,
      basisType: 'field' as const,
      basisFieldCode: 'start_date',
      adjustments: [
        {
          target: 'month' as const,
          type: 'add' as const,
          basisType: 'static' as const,
          basisFieldCode: '',
          staticValue: 1,
        },
      ],
    };

    const migratedV1 = migrateConfig({
      version: 1,
      conditions: [v1Condition],
    });
    expect(migratedV1.version).toBe(3);
    expect(migratedV1.common).toEqual({});
    expect(migratedV1.conditions[0]?.id.length).toBeGreaterThan(0);
    expect(migratedV1.conditions[0]?.isBulkUpdateButtonVisible).toBe(false);
    expect(isPluginConditionMet(migratedV1.conditions[0])).toBe(true);

    const noVersion = {
      conditions: [v1Condition],
    } as unknown as AnyPluginConfig;
    const migratedNoVersion = migrateConfig(noVersion);
    expect(migratedNoVersion.version).toBe(3);
    expect(isPluginConditionMet(migratedNoVersion.conditions[0])).toBe(true);
  });
});
