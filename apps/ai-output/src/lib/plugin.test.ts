import { describe, expect, it } from 'vitest';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import {
  createConfig,
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
} from './plugin';

describe('ai-output plugin config & migration', () => {
  it('createConfig は v2 の初期設定を生成し、バリデーションを通過する', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    const condition = config.conditions[0];
    expect(condition).toBeDefined();
    expect(isPluginConditionMet(condition)).toBe(true);
    if (condition) {
      expect(isUsagePluginConditionMet(condition)).toBe(false);
    }
  });

  it('v1 および version 未指定設定を v2 へマイグレーションし spaceFieldId を補完する', () => {
    const v1Config: AnyPluginConfig = {
      version: 1,
      common: {},
      conditions: [
        {
          id: 'c1',
          memo: '要約',
          aiModel: 'gpt-4o',
          systemPrompt: '要約してください',
          outputFields: [
            { label: '要約', fieldCode: 'summary', type: 'string', description: '要約文' },
            { label: 'タグ', fieldCode: 'tags', type: 'array_string', description: 'タグ一覧' },
          ],
          buttonLabel: 'AI実行',
          executionTiming: 'manual',
          temperature: 0.5,
          maxExternalRecords: 50,
          apiTimeout: 30,
        },
      ],
    };

    const migrated = migrateConfig(v1Config);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions[0]?.spaceFieldId).toBe('');
    expect(migrated.conditions[0]?.outputFields).toEqual([
      { fieldCode: 'summary', description: '要約文' },
      { fieldCode: 'tags', description: 'タグ一覧' },
    ]);
    const migratedCondition = migrated.conditions[0];
    expect(migratedCondition).toBeDefined();
    expect(isPluginConditionMet(migratedCondition)).toBe(true);
    if (migratedCondition) {
      expect(isUsagePluginConditionMet(migratedCondition)).toBe(true);
    }

    const noVersion = {
      common: {},
      conditions: v1Config.conditions,
    } as unknown as AnyPluginConfig;
    expect(migrateConfig(noVersion).version).toBe(2);
  });

  it('isUsagePluginConditionMet は fieldCode の設定された出力先が 1 件以上ある場合のみ true', () => {
    const cond = getNewCondition();
    expect(isUsagePluginConditionMet(cond)).toBe(false);
    expect(
      isUsagePluginConditionMet({
        ...cond,
        outputFields: [{ fieldCode: 'result', description: '' }],
      })
    ).toBe(true);
  });
});
