import { atom, createStore } from 'jotai';
import { describe, expect, it, vi } from 'vitest';
import type { PluginConfigNotifier } from '../react/notifier';
import {
  createDesignSystemPluginConfigStore,
  createDesignSystemSinglePluginConfigStore,
} from './store';

vi.mock('@konomi-app/kintone-utilities', () => ({
  onFileLoad: vi.fn(),
  storePluginConfig: vi.fn(async () => {}),
}));

vi.mock('@repo/design-system', () => ({
  createDesignSystemNotifier: vi.fn(() => ({
    success: vi.fn(),
    error: vi.fn(),
  })),
}));

const mockT = ((key: string) => key) as never;

describe('createDesignSystemPluginConfigStore', () => {
  it('conditions 配列を持つ設定ストアと atom 群を生成できる', () => {
    const notifier: PluginConfigNotifier = { success: vi.fn(), error: vi.fn() };
    const store = createStore();
    const bundle = createDesignSystemPluginConfigStore({
      restorePluginConfig: () => ({
        config: {
          version: 1,
          conditions: [{ id: 'c1', label: 'A' }],
        },
      }),
      createConfig: () => ({
        version: 1,
        conditions: [{ id: 'c1', label: 'A' }],
      }),
      migrateConfig: (raw) =>
        raw as { version: number; conditions: { id: string; label: string }[] },
      t: mockT,
      pluginName: 'test-plugin',
      enableCommonCondition: false,
      notifier,
    });

    expect(store.get(bundle.conditionsLengthAtom)).toBe(1);
    expect(store.get(bundle.selectedConditionAtom).label).toBe('A');
    store.set(bundle.handlePluginConfigResetAtom);
    expect(notifier.success).toHaveBeenCalledWith('common.config.toast.reset');
  });
});

describe('createDesignSystemSinglePluginConfigStore', () => {
  it('単一設定ストアを生成してリセットできる', () => {
    const notifier: PluginConfigNotifier = { success: vi.fn(), error: vi.fn() };
    const store = createStore();
    const bundle = createDesignSystemSinglePluginConfigStore({
      restorePluginConfig: () => ({
        config: { version: 1, name: 'saved' },
      }),
      createConfig: () => ({ version: 1, name: 'default' }),
      migrateConfig: (raw) => raw as { version: number; name: string },
      t: mockT,
      pluginName: 'single-plugin',
      notifier,
    });

    expect(store.get(bundle.pluginConfigAtom)).toEqual({ version: 1, name: 'saved' });
    store.set(bundle.handlePluginConfigResetAtom);
    expect(store.get(bundle.pluginConfigAtom)).toEqual({ version: 1, name: 'default' });
    expect(atom(0)).toBeDefined();
  });
});
