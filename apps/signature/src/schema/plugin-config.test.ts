import { describe, expect, it } from 'vitest';
import {
  createConfig,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_FILE_NAME_PREFIX,
  DEFAULT_IMAGE_QUALITY,
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_WIDTH,
  getNewCondition,
  LatestPluginConfigSchema,
  migrateConfig,
  type PluginConfig,
} from './plugin-config';

describe('signature plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    const cond = config.conditions[0];
    expect(cond).toBeDefined();
    expect(cond?.id).toBeTruthy();
    expect(cond?.targetEvents).toEqual(['create', 'edit', 'detail']);
    expect(cond?.enableOnMobile).toBe(true);
    expect(cond?.imageFormat).toBe('png');
    expect(cond?.imageQuality).toBe(DEFAULT_IMAGE_QUALITY);
    expect(cond?.backgroundMode).toBe('white');
    expect(cond?.saveMode).toBe('append');
    expect(cond?.fileNamePrefix).toBe(DEFAULT_FILE_NAME_PREFIX);
    expect(cond?.defaultPenColor).toBe(DEFAULT_PEN_COLOR);
    expect(cond?.defaultPenWidth).toBe(DEFAULT_PEN_WIDTH);
    expect(cond?.canvasHeight).toBe(DEFAULT_CANVAS_HEIGHT);
  });

  it('次世代フォーマットを含む最新設定をそのまま復元できる', () => {
    const condition = {
      ...getNewCondition(),
      memo: 'お客様署名',
      targetSpaceId: 'signature_space',
      targetFileFieldCode: 'signature_file',
      imageFormat: 'avif' as const,
      imageQuality: 0.85,
      backgroundMode: 'transparent' as const,
      saveMode: 'replace' as const,
    };
    const input: PluginConfig = {
      version: 1,
      conditions: [condition],
    };
    const migrated = migrateConfig(input);
    expect(migrated.conditions[0]).toEqual(condition);
  });

  it('画質や高さが範囲外の不正な設定はデフォルトへ安全にフォールバックする', () => {
    const broken = {
      version: 1,
      conditions: [
        {
          ...getNewCondition(),
          imageQuality: 2.5,
        },
      ],
    } as unknown as PluginConfig;

    expect(LatestPluginConfigSchema.safeParse(broken).success).toBe(false);
    const migrated = migrateConfig(broken);
    expect(migrated.version).toBe(1);
    expect(migrated.conditions[0]?.imageQuality).toBe(DEFAULT_IMAGE_QUALITY);
  });
});
