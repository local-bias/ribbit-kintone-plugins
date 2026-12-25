import { beforeEach, describe, expect, it, vi } from 'vitest';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import { createConfig, migrateConfig, restorePluginConfig } from './plugin';

describe('sort-subtable plugin config', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('migrateConfig が不正値・空配列・非文字列要素を既定値へフォールバックする', () => {
    expect(migrateConfig({})).toEqual(createConfig());
    expect(migrateConfig({ ignoreFields: [] })).toEqual(createConfig());
    expect(migrateConfig({ ignoreFields: ['a', 123 as never] })).toEqual(createConfig());
    expect(migrateConfig({ ignoreFields: ['subtable_a', 'subtable_b'] })).toEqual({
      ignoreFields: ['subtable_a', 'subtable_b'],
    });
  });

  it('restorePluginConfig が保存済み設定と未保存を処理する', () => {
    primitiveRestoreMock.mockReturnValueOnce({ ignoreFields: ['items'] });
    expect(restorePluginConfig().config).toEqual({ ignoreFields: ['items'] });

    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config).toEqual(createConfig());
  });
});
