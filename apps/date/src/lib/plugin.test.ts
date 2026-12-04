import { describe, expect, it } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import { createConfig, isPluginConditionMet, migrateConfig } from './plugin';

describe('date plugin config & migration', () => {
  it('createConfig は v4 設定を生成しスキーマ検証を通過する', () => {
    const config = createConfig();
    expect(config.version).toBe(4);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.targetSubtableCode).toBe('');
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
  });

  it('version 未指定および v1〜v3 設定を v4 へ連鎖マイグレーションし id・一括更新・targetSubtableCode を補完する', () => {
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
    expect(migratedV1.version).toBe(4);
    expect(migratedV1.common).toEqual({});
    expect(migratedV1.conditions[0]?.id.length).toBeGreaterThan(0);
    expect(migratedV1.conditions[0]?.isBulkUpdateButtonVisible).toBe(false);
    expect(migratedV1.conditions[0]?.targetSubtableCode).toBe('');
    expect(isPluginConditionMet(migratedV1.conditions[0])).toBe(true);

    const migratedV3 = migrateConfig({
      version: 3,
      common: {},
      conditions: [
        {
          ...v1Condition,
          id: 'cond-v3',
          isBulkUpdateButtonVisible: true,
          isBulkUpdateButtonVisibleForSpecificEntities: false,
          visibleFor: [{ type: 'user', code: '' }],
        },
      ],
    });
    expect(migratedV3.version).toBe(4);
    expect(migratedV3.conditions[0]?.id).toBe('cond-v3');
    expect(migratedV3.conditions[0]?.targetSubtableCode).toBe('');
    expect(isPluginConditionMet(migratedV3.conditions[0])).toBe(true);

    const noVersion = {
      conditions: [v1Condition],
    } as unknown as AnyPluginConfig;
    const migratedNoVersion = migrateConfig(noVersion);
    expect(migratedNoVersion.version).toBe(4);
    expect(migratedNoVersion.conditions[0]?.targetSubtableCode).toBe('');
    expect(isPluginConditionMet(migratedNoVersion.conditions[0])).toBe(true);
  });

  it('v4 設定の targetSubtableCode をそのまま保持する', () => {
    const base = createConfig();
    const firstCondition = base.conditions[0];
    if (!firstCondition) {
      throw new Error('expected initial condition');
    }
    const v4 = {
      ...base,
      conditions: [
        {
          ...firstCondition,
          targetFieldCode: 'sub_due',
          targetSubtableCode: 'items_table',
        },
      ],
    };

    const migrated = migrateConfig(v4);
    expect(migrated.version).toBe(4);
    expect(migrated.conditions[0]?.targetSubtableCode).toBe('items_table');
    expect(isPluginConditionMet(migrated.conditions[0])).toBe(true);
  });
});
