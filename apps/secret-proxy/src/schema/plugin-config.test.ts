import { describe, expect, it } from 'vitest';
import {
  createConfig,
  getNewCondition,
  migrateConfig,
  type PluginConfig,
  PluginConfigValidationError,
  parseImportedPluginConfig,
  parsePluginConfig,
} from './plugin-config';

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

  it('migrateConfig / parsePluginConfig は有効な V1 設定をそのまま保持する', () => {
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
    expect(parsePluginConfig(valid)).toEqual(valid);
  });

  it('不正な設定・別プラグインの JSON・空配列 conditions を黙って初期化せず例外を投げる', () => {
    expect(() => migrateConfig({ version: 999 } as unknown as PluginConfig)).toThrow(
      PluginConfigValidationError
    );
    expect(() => parsePluginConfig({ version: 1, conditions: [] })).toThrow(
      PluginConfigValidationError
    );
    expect(() => parsePluginConfig({ version: 1, otherPluginField: true })).toThrow(
      PluginConfigValidationError
    );
  });

  it('空 ID・空白のみ ID・重複 ID をスキーマで拒否する', () => {
    const base = getNewCondition();
    expect(() =>
      parsePluginConfig({
        version: 1,
        conditions: [{ ...base, id: '' }],
      })
    ).toThrow(PluginConfigValidationError);

    expect(() =>
      parsePluginConfig({
        version: 1,
        conditions: [{ ...base, id: '   ' }],
      })
    ).toThrow(PluginConfigValidationError);

    expect(() =>
      parsePluginConfig({
        version: 1,
        conditions: [
          { ...base, id: 'dup-id', profileKey: 'api-a' },
          { ...base, id: 'dup-id', profileKey: 'api-b' },
        ],
      })
    ).toThrow(/重複/);
  });

  it('parseImportedPluginConfig は全条件の ID を新規再発行し、不正 JSON を拒否する', () => {
    const source: PluginConfig = {
      version: 1,
      conditions: [
        {
          ...getNewCondition(),
          id: 'orig-1',
          profileKey: 'api-a',
          urlPrefix: 'https://a.example.com/v1',
        },
        {
          ...getNewCondition(),
          id: 'orig-2',
          profileKey: 'api-b',
          urlPrefix: 'https://b.example.com/v1',
        },
      ],
    };

    const imported = parseImportedPluginConfig(source);
    expect(imported.conditions).toHaveLength(2);
    expect(imported.conditions[0]?.id).not.toBe('orig-1');
    expect(imported.conditions[1]?.id).not.toBe('orig-2');
    expect(imported.conditions[0]?.id).not.toBe(imported.conditions[1]?.id);
    expect(imported.conditions.map((c) => c.profileKey)).toEqual(['api-a', 'api-b']);

    expect(() =>
      parseImportedPluginConfig({
        version: 1,
        conditions: [
          { ...source.conditions[0], id: 'same' },
          { ...source.conditions[1], id: 'same' },
        ],
      })
    ).toThrow(PluginConfigValidationError);
  });
});
