import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { copyFieldValues } from '@/lib/copy';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('simply-copy plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
    expect(config.conditions[0]?.embeddingMode).toBe('header');
  });

  it('V1 設定を V3 へマイグレーションできる', () => {
    const v1: AnyPluginConfig = {
      version: 1,
      conditions: [
        {
          fieldSrc: 'address_1',
          fieldDst: 'address_2',
          spaceId: 'copy_space',
          buttonLabel: '住所をコピー',
        },
      ],
    };
    const migrated = migrateConfig(v1);
    expect(migrated.version).toBe(3);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.embeddingMode).toBe('space');
    expect(migrated.conditions[0]?.spaceId).toBe('copy_space');
    expect(migrated.conditions[0]?.buttonLabel).toBe('住所をコピー');
    expect(migrated.conditions[0]?.copyTargetFields).toEqual([
      { src: 'address_1', dst: 'address_2' },
    ]);
  });

  it('V2 設定を V3 へマイグレーションできる', () => {
    const v2: AnyPluginConfig = {
      version: 2,
      conditions: [
        {
          buttonLabel: '一括コピー',
          embeddingMode: 'header',
          spaceId: '',
          copyTargetFields: [
            { src: 'a', dst: 'b' },
            { src: 'c', dst: 'd' },
          ],
        },
      ],
    };
    const migrated = migrateConfig(v2);
    expect(migrated.version).toBe(3);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.copyTargetFields).toHaveLength(2);
  });

  it('最新バージョン（V3）の設定をそのまま復元できる', () => {
    const condition = { ...getNewCondition(), buttonLabel: 'コピー実行' };
    const migrated = migrateConfig({ version: 3, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('copyFieldValues', () => {
  it('テキスト系コピー先には文字列化してコピーし、チェックボックス等の配列は複製する', () => {
    const record: kintoneAPI.RecordData = {
      tags_src: { type: 'CHECK_BOX', value: ['A', 'B'] },
      text_dst: { type: 'SINGLE_LINE_TEXT', value: '' },
      tags_dst: { type: 'CHECK_BOX', value: [] },
    };

    const count = copyFieldValues(record, [
      { src: 'tags_src', dst: 'text_dst' },
      { src: 'tags_src', dst: 'tags_dst' },
      { src: 'missing', dst: 'text_dst' },
    ]);

    expect(count).toBe(2);
    expect(record.text_dst?.value).toBe('A, B');
    expect(record.tags_dst?.value).toEqual(['A', 'B']);
    expect(record.tags_dst?.value).not.toBe(record.tags_src?.value);
  });
});
