import { describe, expect, it } from 'vitest';
import { resolveTransitionUrl } from '@/lib/transition';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('redirect-after-save plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
    expect(config.conditions[0]?.trigger).toEqual(['create', 'edit']);
  });

  it('V1 設定を V2 へマイグレーションできる', () => {
    const v1: AnyPluginConfig = {
      version: 1,
      conditions: [
        {
          trigger: ['create'],
          transitions: [{ type: 'portal', value: '', label: 'ポータルへ' }],
          isDialogHidden: true,
          dialogTitle: '保存完了',
          dialogDescription: '選択してください',
        },
      ],
    };
    const migrated = migrateConfig(v1);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.isDialogHidden).toBe(true);
    expect(migrated.conditions[0]?.transitions[0]?.type).toBe('portal');
  });

  it('version 未指定のレガシー設定も安全に V2 へ変換できる', () => {
    const legacy = {
      conditions: [
        {
          trigger: ['edit'],
          transitions: [{ type: 'custom', value: '/k/42/', label: '別アプリへ' }],
          isDialogHidden: false,
          dialogTitle: '完了',
          dialogDescription: '説明',
        },
      ],
    } as unknown as AnyPluginConfig;

    const migrated = migrateConfig(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions[0]?.trigger).toEqual(['edit']);
    expect(migrated.conditions[0]?.transitions[0]?.value).toBe('/k/42/');
  });

  it('最新バージョン（V2）の設定をそのまま復元できる', () => {
    const condition = { ...getNewCondition(), dialogTitle: 'カスタムタイトル' };
    const migrated = migrateConfig({ version: 2, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('resolveTransitionUrl', () => {
  it('通常スペースでの各遷移タイプURLを正しく生成する', () => {
    const ctx = { appId: 123, guestSpaceId: undefined };
    expect(resolveTransitionUrl({ type: 'portal', value: '', label: '' }, ctx)).toBe('/k/');
    expect(resolveTransitionUrl({ type: 'create', value: '', label: '' }, ctx)).toBe('/k/123/edit');
    expect(resolveTransitionUrl({ type: 'app', value: '45', label: '' }, ctx)).toBe('/k/45');
    expect(resolveTransitionUrl({ type: 'space', value: '9', label: '' }, ctx)).toBe(
      '/k/#/space/9'
    );
    expect(resolveTransitionUrl({ type: 'custom', value: '/k/99/', label: '' }, ctx)).toBe(
      '/k/99/'
    );
    expect(resolveTransitionUrl({ type: 'default', value: '', label: '' }, ctx)).toBeNull();
  });

  it('ゲストスペースでの各遷移タイプURLを正しく生成する', () => {
    const ctx = { appId: 77, guestSpaceId: '10' };
    expect(resolveTransitionUrl({ type: 'portal', value: '', label: '' }, ctx)).toBe(
      '/k/guest/10/'
    );
    expect(resolveTransitionUrl({ type: 'create', value: '', label: '' }, ctx)).toBe(
      '/k/guest/10/77/edit'
    );
    expect(resolveTransitionUrl({ type: 'app', value: '88', label: '' }, ctx)).toBe(
      '/k/guest/10/88'
    );
    expect(resolveTransitionUrl({ type: 'space', value: '5', label: '' }, ctx)).toBe(
      '/k/guest/10/#/space/5'
    );
  });
});
