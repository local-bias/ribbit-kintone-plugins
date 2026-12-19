import { describe, expect, it } from 'vitest';
import { isAiConfigured, isPluginConditionMet, resolveConditionLabel } from '@/lib/plugin';
import {
  AnyPluginConfigSchema,
  createCommonConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('plugin-config schema & helpers', () => {
  it('createConfig で生成した初期設定がスキーマ検証を通る', () => {
    const config = createConfig();
    const parsed = AnyPluginConfigSchema.safeParse(config);
    expect(parsed.success).toBe(true);
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.executionMode).toBe('auto');
  });

  it('migrateConfig は v1 設定をそのまま返す', () => {
    const config = createConfig();
    expect(migrateConfig(config)).toEqual(config);
  });

  it('isPluginConditionMet は自動モードと指定モードで適切に判定する', () => {
    const autoCondition = getNewCondition();
    expect(isPluginConditionMet(autoCondition)).toBe(true);

    const disabledBoth = {
      ...autoCondition,
      enableOnCreateEdit: false,
      enableOnDetail: false,
    };
    expect(isPluginConditionMet(disabledBoth)).toBe(false);

    const emptySpecified = {
      ...autoCondition,
      executionMode: 'specified' as const,
      specifiedFields: [{ id: '1', fieldCode: '', instruction: '' }],
      specifiedSubtables: [],
    };
    expect(isPluginConditionMet(emptySpecified)).toBe(false);

    const validSpecifiedField = {
      ...emptySpecified,
      specifiedFields: [{ id: '1', fieldCode: 'company_name', instruction: '' }],
    };
    expect(isPluginConditionMet(validSpecifiedField)).toBe(true);

    const validSpecifiedSubtable = {
      ...emptySpecified,
      specifiedSubtables: [
        {
          id: 't1',
          tableCode: 'items',
          instruction: '',
          columns: [{ id: 'c1', fieldCode: 'item_name', instruction: '' }],
        },
      ],
    };
    expect(isPluginConditionMet(validSpecifiedSubtable)).toBe(true);
  });

  it('isAiConfigured は登録済みプロキシURLと一致する場合のみ true を返す', () => {
    const common = createCommonConfig();
    expect(isAiConfigured(common)).toBe(false);

    const configured = {
      ...common,
      providerType: 'openai' as const,
      model: 'gpt-4.1-mini',
      registeredProxyEndpoint: 'https://api.openai.com/v1/responses',
    };
    expect(isAiConfigured(configured)).toBe(true);

    const mismatched = {
      ...configured,
      registeredProxyEndpoint: 'https://api.anthropic.com/v1/messages',
    };
    expect(isAiConfigured(mismatched)).toBe(false);

    // kintone AI は現在 Vision 未対応のため false
    const kintoneCommon = {
      ...common,
      providerType: 'kintone' as const,
    };
    expect(isAiConfigured(kintoneCommon)).toBe(false);
  });

  it('resolveConditionLabel は buttonLabel > memo > fallback の優先順位で解決する', () => {
    const base = getNewCondition();
    expect(resolveConditionLabel(base, '既定')).toBe('既定');
    expect(resolveConditionLabel({ ...base, memo: '請求書' }, '既定')).toBe('請求書');
    expect(
      resolveConditionLabel({ ...base, memo: '請求書', buttonLabel: 'スキャン' }, '既定')
    ).toBe('スキャン');
  });
});
