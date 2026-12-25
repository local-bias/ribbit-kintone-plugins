import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageFormatSchema } from '@/schema/image';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import {
  createConfig,
  getNewCondition,
  isPluginConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
  restorePluginConfig,
} from './plugin';

describe('image-converter plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('ImageFormatSchema と V1 設定検証が期待通り動作する', () => {
    expect(ImageFormatSchema.safeParse('webp').success).toBe(true);
    expect(ImageFormatSchema.safeParse('bmp').success).toBe(false);

    const config = createConfig();
    expect(config.version).toBe(1);
    expect(isPluginConditionMet(config.conditions[0])).toBe(true);
    expect(isPluginConditionMet({})).toBe(false);
    expect(isUsagePluginConditionMet(getNewCondition())).toBe(false);
    expect(
      isUsagePluginConditionMet({
        ...getNewCondition(),
        targetSpaceId: 'space-1',
        targetFileFieldCode: 'file_1',
      })
    ).toBe(true);
  });

  it('migrateConfig と restorePluginConfig が未指定 version と未保存を処理する', () => {
    const base = createConfig();
    const migrated = migrateConfig({ common: {}, conditions: base.conditions } as never);
    expect(migrated.version).toBe(1);
    expect(migrated.conditions).toEqual(base.conditions);

    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(1);
  });
});
