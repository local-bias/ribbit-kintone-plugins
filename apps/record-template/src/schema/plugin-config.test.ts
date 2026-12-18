import { describe, expect, it } from 'vitest';
import { isPluginConditionMet, isTemplateAppConfigured } from '@/lib/plugin';
import {
  createConfig,
  getNewCondition,
  LatestPluginConfigSchema,
  migrateConfig,
} from './plugin-config';

describe('plugin-config schema', () => {
  it('createConfig が最新スキーマに準拠した初期設定を返す', () => {
    const config = createConfig();
    const result = LatestPluginConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
    expect(config.version).toBe(1);
    expect(config.common.indexCreate.enabled).toBe(true);
    expect(config.conditions).toEqual([]);
  });

  it('migrateConfig が正常な V1 設定をそのまま保持する', () => {
    const base = createConfig();
    const cond = {
      ...getNewCondition(),
      name: '見積テンプレート',
      spaceFieldId: 'space_quote',
      targetScope: 'specific' as const,
      targetFieldCodes: ['title', 'amount'],
    };
    const config = {
      ...base,
      common: {
        ...base.common,
        templateApp: {
          ...base.common.templateApp,
          appId: '42',
          nameFieldCode: 'template_name',
          dataFieldCode: 'template_data',
        },
      },
      conditions: [cond],
    };

    const migrated = migrateConfig(config);
    expect(migrated).toEqual(config);
  });

  it('migrateConfig が破損した入力を初期設定へフォールバックする', () => {
    const migrated = migrateConfig({ version: 999 } as never);
    expect(migrated.version).toBe(1);
    expect(migrated.common.templateApp.appId).toBe('');
  });

  it('isTemplateAppConfigured が必須3項目の有無を判定する', () => {
    const config = createConfig();
    expect(isTemplateAppConfigured(config.common)).toBe(false);

    config.common.templateApp.appId = '10';
    config.common.templateApp.nameFieldCode = 'template_name';
    expect(isTemplateAppConfigured(config.common)).toBe(false);

    config.common.templateApp.dataFieldCode = 'template_data';
    expect(isTemplateAppConfigured(config.common)).toBe(true);
  });

  it('isPluginConditionMet がスペースID・動作モード・対象フィールドの必須条件を検証する', () => {
    const base = getNewCondition();
    expect(isPluginConditionMet(base)).toBe(false);

    const pickerAll = { ...base, spaceFieldId: 'sp1' };
    expect(isPluginConditionMet(pickerAll)).toBe(true);

    // 無効時は false
    expect(isPluginConditionMet({ ...pickerAll, enabled: false })).toBe(false);

    // 表示画面が両方 false なら false
    expect(isPluginConditionMet({ ...pickerAll, showOnCreate: false, showOnEdit: false })).toBe(
      false
    );

    // direct モードは templateRecordId が必須
    expect(isPluginConditionMet({ ...pickerAll, actionMode: 'direct', templateRecordId: '' })).toBe(
      false
    );
    expect(
      isPluginConditionMet({ ...pickerAll, actionMode: 'direct', templateRecordId: '15' })
    ).toBe(true);

    // specific スコープは対象フィールド1件以上が必須
    expect(
      isPluginConditionMet({ ...pickerAll, targetScope: 'specific', targetFieldCodes: [] })
    ).toBe(false);
    expect(
      isPluginConditionMet({ ...pickerAll, targetScope: 'specific', targetFieldCodes: ['title'] })
    ).toBe(true);
  });
});
