import { describe, expect, it } from 'vitest';
import {
  createConfig,
  getNewCondition,
  LatestPluginConfigSchema,
  migrateConfig,
} from './plugin-config';

describe('plugin-config schema', () => {
  it('createConfig で生成したデフォルト設定がスキーマを通過する', () => {
    const config = createConfig();
    const parsed = LatestPluginConfigSchema.safeParse(config);
    expect(parsed.success).toBe(true);
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.common.fonts.defaultPreset).toBe('noto-sans-jp');
    expect(config.common.ai.providerType).toBe('openai');
    expect(config.common.ai.sendPageImages).toBe(true);
  });

  it('getNewCondition が安全な既定値を持つ条件を生成する', () => {
    const condition = getNewCondition();
    expect(condition.id).toBeTruthy();
    expect(condition.enabled).toBe(true);
    expect(condition.detailOutput.action).toBe('preview');
    expect(condition.indexOutput.defaultMode).toBe('zip');
    expect(condition.indexOutput.maxRecords).toBe(200);
  });

  it('migrateConfig が有効な設定をそのまま返し、不正な設定をフォールバックする', () => {
    const valid = createConfig();
    valid.common.templateApp.appId = '42';
    expect(migrateConfig(valid)).toEqual(valid);

    const invalid = { version: 999 } as unknown as ReturnType<typeof createConfig>;
    const fallback = migrateConfig(invalid);
    expect(fallback.version).toBe(1);
    expect(fallback.conditions).toHaveLength(1);
  });
});
