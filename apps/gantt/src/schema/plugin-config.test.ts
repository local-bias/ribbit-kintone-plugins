import { describe, expect, test } from 'vitest';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  LatestPluginConditionSchema,
  migrateConfig,
} from './plugin-config';

describe('gantt plugin config & migration', () => {
  test('uses standard mode and version 5 for newly created conditions', () => {
    const config = createConfig();
    expect(config.version).toBe(5);
    expect(getNewCondition().recordCreateMode).toBe('standard');
    expect(LatestPluginConditionSchema.safeParse(config.conditions[0]).success).toBe(true);
  });

  test('migrates v1 config through v2/v3/v4 to v5 while preserving category and fields', () => {
    const v1Config: AnyPluginConfig = {
      version: 1,
      common: { memo: 'legacy' },
      conditions: [
        {
          id: 'c1',
          memo: 'プロジェクトA',
          viewId: '10',
          titleFieldCode: 'title',
          startDateFieldCode: 'start',
          endDateFieldCode: 'end',
          assigneeFieldCode: 'assignee',
          categoryFieldCode: 'category',
          progressFieldCode: 'progress',
          colorFieldCode: 'color',
          categorySortFieldCode: 'sort',
          defaultScale: 'week',
        },
        {
          id: 'c2',
          memo: 'カテゴリなし',
          viewId: '20',
          titleFieldCode: 't',
          startDateFieldCode: 's',
          endDateFieldCode: 'e',
          assigneeFieldCode: '',
          categoryFieldCode: '',
          progressFieldCode: '',
          colorFieldCode: '',
          categorySortFieldCode: '',
          defaultScale: 'month',
        },
      ],
    };

    const migrated = migrateConfig(v1Config);
    expect(migrated.version).toBe(5);
    expect(migrated.common).toEqual({ memo: 'legacy' });
    expect(migrated.conditions[0]?.categories).toEqual([{ fieldCode: 'category', colors: [] }]);
    expect(migrated.conditions[0]?.tooltipFieldCodes).toEqual([]);
    expect(migrated.conditions[0]?.dependencyFieldCode).toBe('');
    expect(migrated.conditions[0]?.recordCreateMode).toBe('simple');
    expect(migrated.conditions[1]?.categories).toEqual([]);
    expect(LatestPluginConditionSchema.safeParse(migrated.conditions[0]).success).toBe(true);
    expect(LatestPluginConditionSchema.safeParse(migrated.conditions[1]).success).toBe(true);
  });

  test('uses simple mode for migrated v4 conditions', () => {
    const v4Config: AnyPluginConfig = {
      version: 4,
      common: { memo: '' },
      conditions: [
        {
          id: 'condition-1',
          memo: '',
          viewId: '1',
          titleFieldCode: 'title',
          startDateFieldCode: 'start',
          endDateFieldCode: 'end',
          assigneeFieldCode: '',
          categories: [],
          progressFieldCode: '',
          categorySortFieldCode: '',
          defaultScale: 'day',
          tooltipFieldCodes: [],
          dependencyFieldCode: 'deps',
        },
      ],
    };

    const migrated = migrateConfig(v4Config);
    expect(migrated.version).toBe(5);
    expect(migrated.conditions[0]?.recordCreateMode).toBe('simple');
    expect(migrated.conditions[0]?.dependencyFieldCode).toBe('deps');
  });
});
