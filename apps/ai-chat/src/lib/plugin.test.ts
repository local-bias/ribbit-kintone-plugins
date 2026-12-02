import { describe, expect, it } from 'vitest';
import { type AnyPluginConfig, PluginConfigV16Schema } from '@/schema/plugin-config';
import { createConfig, getNewCondition, isPluginConditionMet, migrateConfig } from './plugin';

describe('ai-chat plugin config & migration', () => {
  it('createConfig は v16 の初期設定を生成し PluginConfigV16Schema を通過する', () => {
    const config = createConfig();
    expect(config.version).toBe(16);
    expect(config.common.providerType).toBe('openrouter');
    expect(config.conditions).toHaveLength(1);
    expect(PluginConfigV16Schema.safeParse(config).success).toBe(true);

    const condition = config.conditions[0];
    expect(condition).toBeDefined();
    if (condition) {
      expect(isPluginConditionMet(condition)).toBe(true);
    }
  });

  it('isPluginConditionMet は id の有無で判定する', () => {
    const condition = getNewCondition();
    expect(isPluginConditionMet(condition)).toBe(true);
    expect(isPluginConditionMet({ ...condition, id: '' })).toBe(false);
  });

  it('v1 および version 未指定設定を v16 へ連鎖マイグレーションできる', () => {
    const v1Config: AnyPluginConfig = {
      version: 1,
      viewId: 'view-1',
      outputAppId: '10',
      outputKeyFieldCode: 'key',
      outputContentFieldCode: 'content',
      logAppId: '20',
      logContentFieldCode: 'legacy_log_content',
    };

    const migrated = migrateConfig(v1Config);
    expect(migrated.version).toBe(16);
    expect(migrated.common.providerType).toBe('openai');
    expect(migrated.common.viewId).toBe('view-1');
    expect(migrated.common.outputAppId).toBe('10');
    expect(migrated.common.logAppId).toBe('20');
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(PluginConfigV16Schema.safeParse(migrated).success).toBe(true);

    const noVersion = {
      viewId: 'view-0',
      outputAppId: '11',
      outputKeyFieldCode: 'k',
      outputContentFieldCode: 'c',
    } as unknown as AnyPluginConfig;
    const migratedNoVersion = migrateConfig(noVersion);
    expect(migratedNoVersion.version).toBe(16);
    expect(PluginConfigV16Schema.safeParse(migratedNoVersion).success).toBe(true);
  });

  it('v2 から v16 へのマイグレーションで assistants の設定を引き継ぎデフォルト値を補完する', () => {
    const v2Config: AnyPluginConfig = {
      version: 2,
      viewId: 'view-2',
      outputAppId: '12',
      outputKeyFieldCode: 'chat_key',
      outputContentFieldCode: 'chat_content',
      assistants: [
        {
          name: '営業アシスタント',
          description: '議事録要約用',
          aiModel: 'gpt-4o',
          aiIcon: 'icon-1',
          temperature: 0.7,
          systemPrompt: '簡潔に要約してください',
          maxTokens: 2048,
        },
      ],
    };

    const migrated = migrateConfig(v2Config);
    expect(migrated.version).toBe(16);
    expect(migrated.common.providerType).toBe('openai');
    expect(migrated.conditions).toHaveLength(1);

    const cond = migrated.conditions[0];
    expect(cond).toBeDefined();
    if (!cond) return;
    expect(cond.id).toBeTruthy();
    expect(cond.name).toBe('営業アシスタント');
    expect(cond.maxTokens).toBe(2048);
    expect(cond.examples).toEqual(['']);
    expect(cond.allowImageUpload).toBe(true);
    expect(cond.reasoningEffort).toBe('model-default');
    expect(cond.verbosity).toBe('model-default');
    expect(cond.allowWebSearch).toBe(false);
    expect(cond.defaultWebSearchEnabled).toBe(false);
    expect(cond.allowImageGeneration).toBe(false);
    expect(cond.enableFactCheck).toBe(false);
    expect(cond.enableFactCheckLog).toBe(false);
    expect(cond.allowHtmlOutput).toBe(false);
    expect(cond.allowQuickReplies).toBe(true);
    expect(PluginConfigV16Schema.safeParse(migrated).success).toBe(true);
  });

  it('v15 から v16 へのマイグレーションでログv2フィールドおよびフォールバックを引き継ぐ', () => {
    const baseCondition = getNewCondition();
    const v15WithV2Fields: AnyPluginConfig = {
      version: 15,
      common: {
        providerType: 'openrouter',
        viewId: 'view-15',
        outputAppId: '100',
        outputKeyFieldCode: 'out_key',
        outputContentFieldCode: 'out_content',
        outputFileFieldCode: 'out_file',
        logAppId: '200',
        logContentFieldCode: 'old_log_content',
        logFileFieldCode: 'log_file',
        logAppVersion: 'v2',
        logAppV2SessionIdFieldCode: 'session_id',
        logAppV2AssistantIdFieldCode: 'assistant_id',
        logAppV2RoleFieldCode: 'role',
        logAppV2ContentFieldCode: 'v2_log_content',
        enablesAnimation: true,
        enablesShiftEnter: true,
        enablesEnter: false,
      },
      conditions: [baseCondition],
    };

    const migratedV2 = migrateConfig(v15WithV2Fields);
    expect(migratedV2.version).toBe(16);
    expect(migratedV2.common.providerType).toBe('openrouter');
    expect(migratedV2.common.logAppSessionIdFieldCode).toBe('session_id');
    expect(migratedV2.common.logAppAssistantIdFieldCode).toBe('assistant_id');
    expect(migratedV2.common.logAppRoleFieldCode).toBe('role');
    expect(migratedV2.common.logAppContentFieldCode).toBe('v2_log_content');
    expect(migratedV2.common.logAppFileFieldCode).toBe('log_file');
    expect(PluginConfigV16Schema.safeParse(migratedV2).success).toBe(true);

    const v15Fallback: AnyPluginConfig = {
      ...v15WithV2Fields,
      common: {
        ...v15WithV2Fields.common,
        logAppV2ContentFieldCode: undefined,
        logAppV2SessionIdFieldCode: undefined,
      },
    };
    const migratedFallback = migrateConfig(v15Fallback);
    expect(migratedFallback.common.logAppContentFieldCode).toBe('old_log_content');
    expect(migratedFallback.common.logAppSessionIdFieldCode).toBe('');
  });
});
