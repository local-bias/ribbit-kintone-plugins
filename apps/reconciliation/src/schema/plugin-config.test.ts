import { describe, expect, it } from 'vitest';
import { isPluginConditionMet } from '@/lib/plugin';
import {
  createCompareField,
  createConfig,
  createKeyMapping,
  getNewCondition,
  LatestPluginConfigSchema,
  migrateConfig,
} from './plugin-config';

describe('plugin-config schema', () => {
  it('createConfig で生成した初期設定が最新スキーマのバリデーションを通る', () => {
    const config = createConfig();
    const result = LatestPluginConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.defaultShowOnlyDiscrepancies).toBe(true);
    expect(config.conditions[0]?.keyMappings).toHaveLength(1);
    expect(config.conditions[0]?.compareFields).toHaveLength(1);
  });

  it('不正な設定を渡すと migrateConfig がデフォルト設定へフォールバックする', () => {
    const migrated = migrateConfig({ version: 99 } as never);
    expect(migrated.version).toBe(1);
    expect(migrated.conditions).toHaveLength(1);
  });

  it('isPluginConditionMet はビューID・照合先アプリID・有効なキーが揃ったときのみ true', () => {
    const empty = getNewCondition();
    expect(isPluginConditionMet(empty)).toBe(false);

    const valid = {
      ...getNewCondition(),
      viewId: '100',
      targetAppId: '42',
      keyMappings: [
        { ...createKeyMapping(), sourceFieldCode: 'invoice_no', targetFieldCode: 'ref_no' },
      ],
      compareFields: [
        { ...createCompareField(), sourceFieldCode: 'amount', targetFieldCode: 'paid' },
      ],
    };
    expect(isPluginConditionMet(valid)).toBe(true);

    const missingKeyTarget = {
      ...valid,
      keyMappings: [{ ...createKeyMapping(), sourceFieldCode: 'invoice_no', targetFieldCode: '' }],
    };
    expect(isPluginConditionMet(missingKeyTarget)).toBe(false);
  });
});
