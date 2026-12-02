import { describe, expect, it } from 'vitest';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  LatestPluginConditionSchema,
  migrateConfig,
} from './plugin-config';

describe('kanban plugin config & migration', () => {
  it('createConfig / getNewCondition は最新バージョン (3) で recordCreateMode: standard を返す', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.conditions).toHaveLength(1);
    expect(getNewCondition().recordCreateMode).toBe('standard');
    expect(LatestPluginConditionSchema.safeParse(config.conditions[0]).success).toBe(true);
  });

  it('v1 から v3 への連鎖マイグレーションで期限・優先度・作成モードを補完し既存設定を保持する', () => {
    const v1Config: AnyPluginConfig = {
      version: 1,
      common: { memo: 'v1' },
      conditions: [
        {
          id: 'cond-1',
          memo: 'タスク管理',
          viewId: '5',
          titleFieldCode: 'title',
          statusFieldCode: 'status',
          assigneeFieldCode: 'assignee',
          descriptionFieldCode: 'desc',
          columnColors: [{ value: '進行中', color: '#3b82f6' }],
          cardDisplayFieldCodes: ['tag'],
          wipLimit: 5,
          sortFieldCode: 'order',
          columnGroupFieldCode: 'team',
        },
      ],
    };

    const migrated = migrateConfig(v1Config);
    expect(migrated.version).toBe(3);
    expect(migrated.common).toEqual({ memo: 'v1' });

    const cond = migrated.conditions[0];
    expect(cond).toEqual({
      ...v1Config.conditions[0],
      deadlineFieldCode: '',
      priorityFieldCode: '',
      priorityColors: [],
      recordCreateMode: 'simple',
    });
    expect(LatestPluginConditionSchema.safeParse(cond).success).toBe(true);
  });

  it('v2 から v3 へのマイグレーションで既存の期限・優先度設定を維持し recordCreateMode: simple を設定する', () => {
    const v2Config: AnyPluginConfig = {
      version: 2,
      common: { memo: '' },
      conditions: [
        {
          id: 'cond-2',
          memo: '',
          viewId: '6',
          titleFieldCode: 'title',
          statusFieldCode: 'status',
          assigneeFieldCode: '',
          descriptionFieldCode: '',
          columnColors: [],
          cardDisplayFieldCodes: [],
          wipLimit: 0,
          sortFieldCode: '',
          columnGroupFieldCode: '',
          deadlineFieldCode: 'due',
          priorityFieldCode: 'priority',
          priorityColors: [{ value: '高', color: '#ef4444' }],
        },
      ],
    };

    const migrated = migrateConfig(v2Config);
    expect(migrated.version).toBe(3);
    expect(migrated.conditions[0]?.deadlineFieldCode).toBe('due');
    expect(migrated.conditions[0]?.priorityFieldCode).toBe('priority');
    expect(migrated.conditions[0]?.priorityColors).toEqual([{ value: '高', color: '#ef4444' }]);
    expect(migrated.conditions[0]?.recordCreateMode).toBe('simple');
  });
});
