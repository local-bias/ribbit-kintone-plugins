import { describe, expect, it } from 'vitest';
import { buildReferenceQuery, resolveLinkHref } from '@/lib/query';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('ref plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
  });

  it('旧形式（version 未指定・refference* 綴り・数値アプリID）を V2 へマイグレーションできる', () => {
    const legacy = {
      conditions: [
        {
          spaceId: 'customer_space',
          keyField: 'customer_code',
          refferenceAppId: 42,
          refferenceKeyField: 'code',
          refferenceField: 'company_name',
          width: 320,
        },
      ],
    } as unknown as AnyPluginConfig;

    const migrated = migrateConfig(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.spaceId).toBe('customer_space');
    expect(migrated.conditions[0]?.keyField).toBe('customer_code');
    expect(migrated.conditions[0]?.referenceAppId).toBe('42');
    expect(migrated.conditions[0]?.referenceKeyField).toBe('code');
    expect(migrated.conditions[0]?.referenceField).toBe('company_name');
    expect(migrated.conditions[0]?.width).toBe(320);
  });

  it('最新バージョン（V2）の設定をそのまま復元できる', () => {
    const condition = {
      ...getNewCondition(),
      spaceId: 'sp1',
      referenceAppId: '10',
      referenceField: 'title',
    };
    const migrated = migrateConfig({ version: 2, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('ref query and link helpers', () => {
  it('テキスト・選択肢・ユーザーフィールドのクエリを安全にエスケープして生成する', () => {
    expect(buildReferenceQuery('code', { type: 'SINGLE_LINE_TEXT', value: 'A"01\\X' })).toBe(
      'code = "A\\"01\\\\X"'
    );
    expect(buildReferenceQuery('status', { type: 'DROP_DOWN', value: '進行中' })).toBe(
      'status in ("進行中")'
    );
    expect(
      buildReferenceQuery('members', {
        type: 'USER_SELECT',
        value: [
          { code: 'alice', name: 'Alice' },
          { code: 'bob', name: 'Bob' },
        ],
      })
    ).toBe('members in ("alice", "bob")');
    expect(buildReferenceQuery('code', { type: 'SINGLE_LINE_TEXT', value: '' })).toBeNull();
  });

  it('参照先キーフィールドの型が指定された場合はその型に応じた演算子を使用する', () => {
    expect(
      buildReferenceQuery('target_dropdown', { type: 'SINGLE_LINE_TEXT', value: 'A' }, 'DROP_DOWN')
    ).toBe('target_dropdown in ("A")');
    expect(
      buildReferenceQuery('target_text', { type: 'DROP_DOWN', value: 'A' }, 'SINGLE_LINE_TEXT')
    ).toBe('target_text = "A"');
  });

  it('resolveLinkHref が URL・メール・電話を安全に解決し危険スキームを拒否する', () => {
    expect(resolveLinkHref('https://example.com')).toBe('https://example.com');
    expect(resolveLinkHref('test@example.com')).toBe('mailto:test@example.com');
    expect(resolveLinkHref('03-1234-5678')).toBe('tel:03-1234-5678');
    expect(resolveLinkHref('javascript:alert(1)')).toBeNull();
  });
});
