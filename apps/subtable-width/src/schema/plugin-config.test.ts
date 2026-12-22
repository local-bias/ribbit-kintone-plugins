import { describe, expect, it } from 'vitest';
import { buildSubtableWidthCss } from '@/lib/subtable-style';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('subtable-width plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
    expect(config.conditions[0]?.fields).toEqual([{ code: '', width: 200 }]);
  });

  it('旧形式（version 未指定・label 付きフィールド）を V2 へマイグレーションできる', () => {
    const legacy = {
      conditions: [
        {
          targetSubtableCode: 'order_items',
          fields: [
            { code: 'item_name', label: '商品名', width: 300 },
            { code: 'internal_note', label: '備考', width: 0 },
          ],
        },
      ],
    } as unknown as AnyPluginConfig;

    const migrated = migrateConfig(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.targetSubtableCode).toBe('order_items');
    expect(migrated.conditions[0]?.fields).toEqual([
      { code: 'item_name', width: 300 },
      { code: 'internal_note', width: 0 },
    ]);
  });

  it('最新バージョン（V2）の設定をそのまま復元できる', () => {
    const condition = {
      ...getNewCondition(),
      targetSubtableCode: 'details',
      fields: [{ code: 'col_a', width: 150 }],
    };
    const migrated = migrateConfig({ version: 2, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('buildSubtableWidthCss', () => {
  it('幅が正の場合は width 指定、0 の場合は非表示CSSを生成し不正なIDを除外する', () => {
    const css = buildSubtableWidthCss([
      { fieldId: '55123', width: 240 },
      { fieldId: '55124', width: 0 },
      { fieldId: 'bad;color:red', width: 100 },
    ]);

    expect(css).toBe(
      'body[data-ribbit-subtable-width] .label-55123 { width: 240px; }\nbody[data-ribbit-subtable-width] .label-55124, body[data-ribbit-subtable-width] .value-55124 { display: none; }'
    );
  });
});
