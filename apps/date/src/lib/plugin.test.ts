import type { FieldConditionValue as DesignSystemFieldConditionValue } from '@repo/design-system';
import type { FieldConditionValue as UtilsFieldConditionValue } from '@repo/utils/kintone-condition';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import { createConfig, getNewCalculation, isPluginConditionMet, migrateConfig } from './plugin';

describe('date plugin config & migration', () => {
  it('createConfig は v5 設定を生成しスキーマ検証を通過する', () => {
    const config = createConfig();
    expect(config.version).toBe(5);
    expect(config.conditions).toHaveLength(1);
    const first = config.conditions[0];
    expect(first?.targetSubtableCode).toBe('');
    expect(first?.unmatchedBehavior).toBe('keep');
    expect(first?.calculations).toHaveLength(1);
    expect(first?.calculations[0]?.matchConditions).toEqual([]);
    expect(first?.calculations[0]?.matchConditionLogic).toBe('and');
    expect(isPluginConditionMet(first)).toBe(true);
  });

  it('version 未指定および v1〜v4 設定を v5 へ連鎖マイグレーションし既存計算を calculations[0] へ移行する', () => {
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
    expect(migratedV1.version).toBe(5);
    expect(migratedV1.common).toEqual({});
    expect(migratedV1.conditions[0]?.id.length).toBeGreaterThan(0);
    expect(migratedV1.conditions[0]?.isBulkUpdateButtonVisible).toBe(false);
    expect(migratedV1.conditions[0]?.targetSubtableCode).toBe('');
    expect(migratedV1.conditions[0]?.unmatchedBehavior).toBe('keep');
    expect(migratedV1.conditions[0]?.calculations).toHaveLength(1);
    expect(migratedV1.conditions[0]?.calculations[0]).toMatchObject({
      label: '',
      matchConditions: [],
      matchConditionLogic: 'and',
      basisType: 'field',
      basisFieldCode: 'start_date',
      adjustments: v1Condition.adjustments,
    });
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
    expect(migratedV3.version).toBe(5);
    expect(migratedV3.conditions[0]?.id).toBe('cond-v3');
    expect(migratedV3.conditions[0]?.targetSubtableCode).toBe('');
    expect(migratedV3.conditions[0]?.calculations[0]?.basisFieldCode).toBe('start_date');
    expect(isPluginConditionMet(migratedV3.conditions[0])).toBe(true);

    const migratedV4 = migrateConfig({
      version: 4,
      common: {},
      conditions: [
        {
          ...v1Condition,
          id: 'cond-v4',
          targetFieldCode: 'sub_due',
          targetSubtableCode: 'items_table',
          isBulkUpdateButtonVisible: false,
          isBulkUpdateButtonVisibleForSpecificEntities: false,
          visibleFor: [{ type: 'user', code: '' }],
        },
      ],
    });
    expect(migratedV4.version).toBe(5);
    expect(migratedV4.conditions[0]?.targetSubtableCode).toBe('items_table');
    expect(migratedV4.conditions[0]?.calculations).toHaveLength(1);
    expect(migratedV4.conditions[0]?.calculations[0]?.adjustments).toEqual(v1Condition.adjustments);
    expect(isPluginConditionMet(migratedV4.conditions[0])).toBe(true);

    const noVersion = {
      conditions: [v1Condition],
    } as unknown as AnyPluginConfig;
    const migratedNoVersion = migrateConfig(noVersion);
    expect(migratedNoVersion.version).toBe(5);
    expect(migratedNoVersion.conditions[0]?.targetSubtableCode).toBe('');
    expect(migratedNoVersion.conditions[0]?.calculations).toHaveLength(1);
    expect(isPluginConditionMet(migratedNoVersion.conditions[0])).toBe(true);
  });

  it('v5 設定の複数計算・適用条件・unmatchedBehavior をそのまま保持する', () => {
    const base = createConfig();
    const firstCondition = base.conditions[0];
    if (!firstCondition) {
      throw new Error('expected initial condition');
    }
    const calcA = {
      ...getNewCalculation(),
      label: '計算A',
      matchConditions: [
        { fieldCode: 'type', conditionType: 'equal' as const, conditionValue: 'aaa' },
      ],
    };
    const calcB = {
      ...getNewCalculation(),
      label: '計算B',
      matchConditions: [
        { fieldCode: 'type', conditionType: 'equal' as const, conditionValue: 'bbb' },
      ],
    };

    const v5 = {
      ...base,
      conditions: [
        {
          ...firstCondition,
          targetFieldCode: 'sub_due',
          targetSubtableCode: 'items_table',
          unmatchedBehavior: 'clear' as const,
          calculations: [calcA, calcB],
        },
      ],
    };

    const migrated = migrateConfig(v5);
    expect(migrated.version).toBe(5);
    expect(migrated.conditions[0]?.targetSubtableCode).toBe('items_table');
    expect(migrated.conditions[0]?.unmatchedBehavior).toBe('clear');
    expect(migrated.conditions[0]?.calculations).toHaveLength(2);
    expect(migrated.conditions[0]?.calculations[0]?.label).toBe('計算A');
    expect(migrated.conditions[0]?.calculations[1]?.label).toBe('計算B');
    expect(isPluginConditionMet(migrated.conditions[0])).toBe(true);
  });

  it('isPluginConditionMet は不正な matchConditions や空の calculations を拒否する', () => {
    const validCondition = createConfig().conditions[0];
    if (!validCondition) {
      throw new Error('expected initial condition');
    }

    // calculations が空配列
    expect(isPluginConditionMet({ ...validCondition, calculations: [] })).toBe(false);

    // selectIncludes なのに conditionValue が欠損
    expect(
      isPluginConditionMet({
        ...validCondition,
        calculations: [
          {
            ...getNewCalculation(),
            matchConditions: [{ fieldCode: 'status', conditionType: 'selectIncludes' }],
          },
        ],
      })
    ).toBe(false);

    // 未知の conditionType
    expect(
      isPluginConditionMet({
        ...validCondition,
        calculations: [
          {
            ...getNewCalculation(),
            matchConditions: [{ fieldCode: 'status', conditionType: 'invalidType' }],
          },
        ],
      })
    ).toBe(false);
  });

  it('@repo/design-system と @repo/utils/kintone-condition の FieldConditionValue 型が完全一致する', () => {
    expectTypeOf<DesignSystemFieldConditionValue>().toEqualTypeOf<UtilsFieldConditionValue>();
  });
});
