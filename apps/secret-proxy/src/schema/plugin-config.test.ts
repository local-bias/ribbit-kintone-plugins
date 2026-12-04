import { describe, expect, it } from 'vitest';
import { createConfig, getNewCondition, migrateConfig, type PluginConfig } from './plugin-config';

describe('plugin-config schema', () => {
  it('createConfig は初期バージョン 1 とデフォルト条件を返す', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]).toMatchObject({
      profileKey: '',
      memo: '',
      enabled: true,
      urlPrefix: '',
      methods: ['GET'],
      secretHeaderNames: [],
      secretDataKeys: [],
    });
  });

  it('migrateConfig は有効な V1 設定をそのまま保持する', () => {
    const valid: PluginConfig = {
      version: 1,
      conditions: [
        {
          ...getNewCondition(),
          profileKey: 'openai',
          memo: 'OpenAI API',
          enabled: true,
          urlPrefix: 'https://api.openai.com/v1',
          methods: ['POST'],
          secretHeaderNames: ['Authorization'],
          secretDataKeys: [],
        },
      ],
    };
    expect(migrateConfig(valid)).toEqual(valid);
  });

  it('migrateConfig は不正なオブジェクトを受け取ったらデフォルト設定にフォールバックする', () => {
    const migrated = migrateConfig({ version: 999 } as unknown as PluginConfig);
    expect(migrated.version).toBe(1);
    expect(migrated.conditions).toHaveLength(1);
  });
});
