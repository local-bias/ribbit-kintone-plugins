import { describe, expect, it } from 'vitest';
import { buildNewRecordUrl, consumePendingTemplate, savePendingTemplate } from './pending-template';

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
};

describe('pending-template', () => {
  it('保存した保留テンプレートを1回限り取り出せる', () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;

    const saved = savePendingTemplate(
      'plugin-abc',
      {
        appId: '12',
        templateRecordId: '5',
        templateName: '見積標準',
        targetScope: 'specific',
        targetFieldCodes: ['title'],
        excludeFieldCodes: [],
        overwriteMode: 'emptyOnly',
      },
      now,
      storage
    );
    expect(saved).toBe(true);

    const first = consumePendingTemplate('plugin-abc', '12', now + 1000, storage);
    expect(first?.templateRecordId).toBe('5');
    expect(first?.targetScope).toBe('specific');
    expect(first?.overwriteMode).toBe('emptyOnly');

    // 2回目は消費済みで null
    expect(consumePendingTemplate('plugin-abc', '12', now + 2000, storage)).toBeNull();
  });

  it('TTL を過ぎた保留テンプレートは破棄される', () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;

    savePendingTemplate(
      'plugin-abc',
      {
        appId: '12',
        templateRecordId: '5',
        templateName: '期限切れ',
        targetScope: 'all',
        targetFieldCodes: [],
        excludeFieldCodes: [],
        overwriteMode: 'overwrite',
      },
      now,
      storage
    );

    expect(consumePendingTemplate('plugin-abc', '12', now + 10 * 60 * 1000, storage)).toBeNull();
  });

  it('buildNewRecordUrl が PC/モバイル・通常/ゲストスペースの安全なURLを生成する', () => {
    expect(buildNewRecordUrl({ appId: '42', mobile: false })).toBe('/k/42/edit');
    expect(buildNewRecordUrl({ appId: '42', mobile: true })).toBe('/k/m/42/edit');
    expect(buildNewRecordUrl({ appId: '42', guestSpaceId: '7', mobile: false })).toBe(
      '/k/guest/7/42/edit'
    );
    expect(buildNewRecordUrl({ appId: '42', guestSpaceId: '7', mobile: true })).toBe(
      '/k/guest/7/m/42/edit'
    );
    expect(buildNewRecordUrl({ appId: '../evil', mobile: false })).toBeNull();
    expect(buildNewRecordUrl({ appId: '42', guestSpaceId: 'bad', mobile: false })).toBeNull();
  });
});
