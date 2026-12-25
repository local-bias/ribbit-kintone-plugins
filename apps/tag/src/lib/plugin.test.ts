import { beforeEach, describe, expect, it, vi } from 'vitest';

const { primitiveRestoreMock } = vi.hoisted(() => ({
  primitiveRestoreMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: primitiveRestoreMock,
}));

import { createConfig, getConditionField, getUpdatedStorage, restorePluginConfig } from './plugin';

describe('tag lib/plugin', () => {
  beforeEach(() => {
    primitiveRestoreMock.mockReset();
  });

  it('getUpdatedStorage が元オブジェクトを破壊せず更新し、getConditionField が値を返す', () => {
    const base = createConfig();
    const updated = getUpdatedStorage(base, {
      conditionIndex: 0,
      key: 'targetField',
      value: 'tag_field',
    });
    expect(base.conditions[0]?.targetField).toBe('');
    expect(
      getConditionField(updated, {
        conditionIndex: 0,
        key: 'targetField',
        defaultValue: 'fallback',
      })
    ).toBe('tag_field');
    expect(
      getConditionField(updated, {
        conditionIndex: 5,
        key: 'targetField',
        defaultValue: 'fallback',
      })
    ).toBe('fallback');
  });

  it('restorePluginConfig が未保存時に V3 既定設定を返す', () => {
    primitiveRestoreMock.mockReturnValueOnce(null);
    expect(restorePluginConfig().config.version).toBe(3);
  });
});
