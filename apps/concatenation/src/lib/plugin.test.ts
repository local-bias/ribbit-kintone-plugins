import { beforeEach, describe, expect, it, vi } from 'vitest';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import { createConfig, migrateConfig, restorePluginConfig } from './plugin';

describe('concatenation plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('createConfig が version: 2 の既定設定を返す', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
  });

  it('migrateConfig が undefined / V1 の設定へ id を付与して V2 へ移行する', () => {
    const legacy = {
      version: 1 as const,
      conditions: [
        {
          targetField: 'full_name',
          concatenationItems: [],
        },
      ],
    };
    const migrated = migrateConfig(legacy as never);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions[0]?.targetField).toBe('full_name');
    expect(typeof migrated.conditions[0]?.id).toBe('string');
    expect(migrated.conditions[0]?.id.length).toBeGreaterThan(0);

    const noVersion = migrateConfig({
      conditions: [{ targetField: 'code', concatenationItems: [] }],
    } as never);
    expect(noVersion.version).toBe(2);
    expect(noVersion.conditions[0]?.targetField).toBe('code');
  });

  it('restorePluginConfig が未保存時に既定設定を返す', () => {
    primitiveRestoreMock.mockReturnValueOnce(null);
    const restored = restorePluginConfig();
    expect(restored.config.version).toBe(2);
    expect(restored.error).toBeUndefined();
  });
});
