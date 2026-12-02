import { describe, expect, it } from 'vitest';
import { lookupEdition } from '#edition';
import type { AnyPluginConfig } from '@/schema/plugin-config';
import { LatestPluginConditionSchema } from '@/schema/plugin-config';
import {
  cleanse,
  createConfig,
  getConditionField,
  getNewCondition,
  migrateConfig,
  validateCondition,
} from './plugin';

describe('plugin config & migration', () => {
  it('新規作成設定は最新バージョン (14) で enablesPersistentCache: true とエディション既定チャンクを持つ', () => {
    const config = createConfig();
    expect(config.version).toBe(14);
    expect(config.conditions).toHaveLength(1);
    const cond = config.conditions[0];
    expect(cond?.enablesPersistentCache).toBe(true);
    expect(cond?.paginationChunk).toBe(lookupEdition.defaultPaginationChunk);
    expect(() => validateCondition(cond)).not.toThrow();
  });

  it('v1 から v14 までの連鎖マイグレーションが全項目を欠落なく変換し、最新スキーマに適合する', () => {
    const v1Config: AnyPluginConfig = {
      version: 1,
      common: {},
      conditions: [
        {
          srcAppId: '42',
          srcField: 'customer_code',
          dstField: 'code',
          copies: [{ from: 'customer_name', to: 'name' }],
          sees: ['customer_name', 'tel'],
          enablesCache: true,
          enablesValidation: true,
          autoLookup: true,
          saveAndLookup: false,
          query: 'status = "有効"',
          ignoresLetterCase: false,
          ignoresKatakana: true,
          ignoresZenkakuEisuji: false,
          ignoresHankakuKatakana: true,
        },
      ],
    };

    const migrated = migrateConfig(v1Config);
    expect(migrated.version).toBe(14);
    expect(migrated.conditions).toHaveLength(1);

    const cond = migrated.conditions[0];
    expect(cond).toBeDefined();
    if (!cond) throw new Error('migrated condition is missing');

    // v1 -> v2: ignores* の反転
    expect(cond.isCaseSensitive).toBe(true);
    expect(cond.isKatakanaSensitive).toBe(false);
    expect(cond.isZenkakuEisujiSensitive).toBe(true);
    expect(cond.isHankakuKatakanaSensitive).toBe(false);

    // v2 -> v3 -> v4
    expect(cond.srcSpaceId).toBeNull();
    expect(cond.isSrcAppGuestSpace).toBe(false);
    expect(cond.id.length).toBeGreaterThan(0);

    // v4 -> v5: sees -> displayFields (先頭に srcField が isLookupField: true で入る)
    expect(cond.displayFields.map((f) => [f.fieldCode, f.isLookupField])).toEqual([
      ['customer_code', true],
      ['customer_name', false],
      ['tel', false],
    ]);

    // v8 -> v9: query -> filterQuery
    expect(cond.filterMode).toBe('freeWord');
    expect(cond.filterQuery).toBe('status = "有効"');
    expect(cond.isFailSoftEnabled).toBe(true);

    // v9 -> v10: copies に disabled: false 付与
    expect(cond.copies).toEqual([{ from: 'customer_name', to: 'name', disabled: false }]);

    // v10 -> v11 -> v12
    expect(cond.isLookupToggleEnabled).toBe(false);
    expect(cond.dynamicConditions[0]?.conditionType).toBe('appField');

    // v12 -> v13 -> v14: 既存ユーザーは永続キャッシュを既定無効にする
    expect(cond.paginationChunk).toBe(lookupEdition.defaultPaginationChunk);
    expect(cond.enablesPersistentCache).toBe(false);

    // 最新スキーマのバリデーション通過
    expect(LatestPluginConditionSchema.safeParse(cond).success).toBe(true);
  });

  it('version 未指定の旧設定および非空 dynamicCondition / insubtableCopies を持つ v7 設定も最新へ移行できる', () => {
    const legacyNoVersion = {
      common: {},
      conditions: [
        {
          srcAppId: '7',
          srcField: 'code',
          dstField: 'dst_code',
          copies: [],
          sees: [],
          enablesCache: true,
          enablesValidation: false,
          autoLookup: true,
          saveAndLookup: false,
          query: '',
        },
      ],
    } as unknown as AnyPluginConfig;

    const fromNoVersion = migrateConfig(legacyNoVersion);
    expect(fromNoVersion.version).toBe(14);
    expect(LatestPluginConditionSchema.safeParse(fromNoVersion.conditions[0]).success).toBe(true);

    const v7Config: AnyPluginConfig = {
      version: 7,
      common: {},
      conditions: [
        {
          id: 'cond-v7',
          type: 'subtable',
          srcAppId: '42',
          srcSpaceId: null,
          isSrcAppGuestSpace: false,
          srcField: 'item_code',
          dstField: 'dst_item_code',
          copies: [{ from: 'name', to: 'dst_name' }],
          displayFields: [{ id: 'df1', fieldCode: 'item_code', isLookupField: true }],
          sortCriteria: [{ fieldCode: 'item_code', order: 'asc' }],
          enablesCache: true,
          enablesValidation: false,
          autoLookup: true,
          saveAndLookup: false,
          query: 'active = "1"',
          isCaseSensitive: false,
          isKatakanaSensitive: false,
          isZenkakuEisujiSensitive: false,
          isHankakuKatakanaSensitive: false,
          dstSubtableFieldCode: 'details',
          dstInsubtableFieldCode: 'row_code',
          insubtableCopies: [{ from: 'price', to: 'row_price' }],
          isAutoCompletionEnabled: true,
          dynamicCondition: [
            {
              type: 'exclude',
              isFuzzySearchEnabled: false,
              sourceFieldCode: 'src_category',
              targetFieldCode: 'dst_category',
            },
          ],
        },
      ],
    };

    const migrated = migrateConfig(v7Config);
    expect(migrated.version).toBe(14);
    const cond = migrated.conditions[0];
    expect(cond?.dynamicConditions).toEqual([
      {
        type: 'exclude',
        conditionType: 'appField',
        srcAppFieldCode: 'src_category',
        dstAppFieldCode: 'dst_category',
        dstAppInsubtableFieldCode: '',
      },
    ]);
    expect(cond?.insubtableCopies).toEqual([{ from: 'price', to: 'row_price', disabled: false }]);
    expect(LatestPluginConditionSchema.safeParse(cond).success).toBe(true);
  });

  it('v13 から v14 への単体マイグレーションで enablesPersistentCache が false になる', () => {
    const base = getNewCondition();
    const { enablesPersistentCache: _ignored, ...v13Condition } = base;
    const v13Config = {
      version: 13 as const,
      common: {},
      conditions: [v13Condition],
    };

    const migrated = migrateConfig(v13Config);
    expect(migrated.version).toBe(14);
    expect(migrated.conditions[0]?.enablesPersistentCache).toBe(false);
  });

  it('cleanse は空の copies / displayFields / sortCriteria を非破壊で除去する', () => {
    const config = createConfig();
    const cond = config.conditions[0];
    if (!cond) throw new Error('missing condition');
    cond.copies = [
      { from: 'a', to: 'b', disabled: false },
      { from: '', to: 'c', disabled: false },
      { from: 'd', to: '', disabled: false },
    ];
    cond.displayFields = [
      { id: '1', fieldCode: 'name', isLookupField: true },
      { id: '2', fieldCode: '', isLookupField: false },
    ];
    cond.sortCriteria = [
      { fieldCode: 'code', order: 'asc' },
      { fieldCode: '', order: 'desc' },
    ];

    const cleansed = cleanse(config);
    expect(cleansed.conditions[0]?.copies).toEqual([{ from: 'a', to: 'b', disabled: false }]);
    expect(cleansed.conditions[0]?.displayFields).toEqual([
      { id: '1', fieldCode: 'name', isLookupField: true },
    ]);
    expect(cleansed.conditions[0]?.sortCriteria).toEqual([{ fieldCode: 'code', order: 'asc' }]);
    // 元オブジェクトは破壊されていないこと
    expect(config.conditions[0]?.copies).toHaveLength(3);
  });

  it('getConditionField は存在する条件の値を返し、範囲外インデックスでは defaultValue を返す', () => {
    const config = createConfig();
    if (config.conditions[0]) {
      config.conditions[0].srcAppId = '99';
    }
    expect(
      getConditionField(config, { conditionIndex: 0, key: 'srcAppId', defaultValue: '0' })
    ).toBe('99');
    expect(
      getConditionField(config, { conditionIndex: 5, key: 'srcAppId', defaultValue: '0' })
    ).toBe('0');
  });
});
