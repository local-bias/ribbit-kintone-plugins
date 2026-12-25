import { describe, expect, it } from 'vitest';
import { AnyPluginConfigSchema } from '@/schema/plugin-config';
import { DEFAULT_COLOR } from './constants';
import { createCondition, createConfig, migrateConfig } from './plugin';

describe('plugin config schema & migration', () => {
  it('createConfig は新規導入向けに自動生成（グループ有効）を初期値とする', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.common.mode).toBe('auto');
    expect(config.common.autoTargets).toEqual({
      groups: true,
      labels: false,
      spaces: false,
    });
    expect(config.common.autoOpenGroup).toBe(true);
    expect(config.common.hideHiddenTargets).toBe(true);
    expect(config.conditions).toEqual([]);
    expect(() => AnyPluginConfigSchema.parse(config)).not.toThrow();
  });

  it('v1 設定を v3 へ後方互換マイグレーションできる', () => {
    const v1 = AnyPluginConfigSchema.parse({
      version: 1,
      tocTitle: '旧目次',
      maxWidth: 300,
      headings: [
        { spaceId: 'sp_1', label: '基本情報' },
        { spaceId: 'sp_2', label: '請求情報', color: '#ff0000' },
      ],
    });

    const migrated = migrateConfig(v1);
    expect(migrated).toEqual({
      version: 3,
      common: {
        type: 'sticky-left',
        tocTitle: '旧目次',
        maxWidth: 300,
        mode: 'manual',
        autoTargets: { groups: true, labels: false, spaces: false },
        autoDefaultColor: DEFAULT_COLOR,
        autoOpenGroup: true,
        hideHiddenTargets: true,
      },
      conditions: [
        {
          id: 'migrated-0-sp_1',
          targetType: 'space',
          targetKey: 'sp_1',
          label: '基本情報',
          color: DEFAULT_COLOR,
          renderHeading: true,
        },
        {
          id: 'migrated-1-sp_2',
          targetType: 'space',
          targetKey: 'sp_2',
          label: '請求情報',
          color: '#ff0000',
          renderHeading: true,
        },
      ],
    });
  });

  it('v2 設定を v3 へ後方互換マイグレーションできる', () => {
    const v2 = AnyPluginConfigSchema.parse({
      version: 2,
      common: {
        type: 'sidebar-right',
        tocTitle: 'セクション',
        maxWidth: null,
      },
      conditions: [{ spaceId: 'sp_main', label: 'メイン', color: '#336699' }],
    });

    const migrated = migrateConfig(v2);
    expect(migrated.version).toBe(3);
    expect(migrated.common.type).toBe('sidebar-right');
    expect(migrated.common.mode).toBe('manual');
    expect(migrated.common.maxWidth).toBeNull();
    expect(migrated.conditions).toEqual([
      {
        id: 'migrated-0-sp_main',
        targetType: 'space',
        targetKey: 'sp_main',
        label: 'メイン',
        color: '#336699',
        renderHeading: true,
      },
    ]);
  });

  it('createCondition はスペース種別のみ renderHeading=true とする', () => {
    expect(createCondition('group').renderHeading).toBe(false);
    expect(createCondition('label').renderHeading).toBe(false);
    expect(createCondition('space').renderHeading).toBe(true);
  });

  it('v3 設定の不正カラー・重複ID・負のmaxWidthを安全に正規化する', () => {
    const dirtyV3 = AnyPluginConfigSchema.parse({
      version: 3,
      common: {
        type: 'sticky-left',
        tocTitle: '目次',
        maxWidth: -100,
        mode: 'manual',
        autoTargets: { groups: true, labels: false, spaces: false },
        autoDefaultColor: 'red; } body { display: none; } .x {',
        autoOpenGroup: true,
        hideHiddenTargets: true,
      },
      conditions: [
        {
          id: 'dup-id',
          targetType: 'space',
          targetKey: 'sp_1',
          label: '1',
          color: '#12ab34',
          renderHeading: true,
        },
        {
          id: 'dup-id',
          targetType: 'space',
          targetKey: 'sp_2',
          label: '2',
          color: 'url(javascript:alert(1))',
          renderHeading: true,
        },
        {
          id: '   ',
          targetType: 'group',
          targetKey: 'grp_1',
          label: '3',
          color: '#fff',
          renderHeading: false,
        },
      ],
    });

    const normalized = migrateConfig(dirtyV3);
    expect(normalized.common.maxWidth).toBeNull();
    expect(normalized.common.autoDefaultColor).toBe(DEFAULT_COLOR);
    expect(normalized.conditions[0]?.color).toBe('#12ab34');
    expect(normalized.conditions[1]?.color).toBe(DEFAULT_COLOR);
    expect(normalized.conditions[2]?.color).toBe('#fff');

    const ids = normalized.conditions.map((c) => c.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => id.trim().length > 0)).toBe(true);
  });
});
