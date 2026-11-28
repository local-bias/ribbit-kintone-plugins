import { z } from 'zod';
import { SortingOperatorSchema } from './sorting';

const PluginConditionV1Schema = z.object({
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  sees: z.array(z.string()),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  ignoresLetterCase: z.boolean().optional(),
  ignoresKatakana: z.boolean().optional(),
  ignoresZenkakuEisuji: z.boolean().optional(),
  ignoresHankakuKatakana: z.boolean().optional(),
});

const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: z.object({}),
  conditions: z.array(PluginConditionV1Schema),
});

const PluginConditionV2Schema = z.object({
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  sees: z.array(z.string()),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
});
const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});

const PluginConditionV3Schema = z.object({
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  sees: z.array(z.string()),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
});
const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  conditions: z.array(PluginConditionV3Schema),
});

const PluginConditionV4Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  sees: z.array(z.string()),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
});
const PluginConfigV4Schema = z.object({
  version: z.literal(4),
  common: z.object({}),
  conditions: z.array(PluginConditionV4Schema),
});

const PluginConditionV5Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
});
const PluginConfigV5Schema = z.object({
  version: z.literal(5),
  common: z.object({}),
  conditions: z.array(PluginConditionV5Schema),
});

const PluginConditionV6Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string() })),
});
const PluginConfigV6Schema = z.object({
  version: z.literal(6),
  common: z.object({}),
  conditions: z.array(PluginConditionV6Schema),
});

const PluginConditionV7Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string() })),
  isAutoCompletionEnabled: z.boolean(),
  dynamicCondition: z.array(
    z.object({
      type: z.union([z.literal('include'), z.literal('exclude')]),
      isFuzzySearchEnabled: z.boolean(),
      targetFieldCode: z.string(),
      sourceFieldCode: z.string(),
    })
  ),
});
const PluginConfigV7Schema = z.object({
  version: z.literal(7),
  common: z.object({}),
  conditions: z.array(PluginConditionV7Schema),
});

const PluginConditionV8Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  query: z.string(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string() })),
  isAutoCompletionEnabled: z.boolean(),
  dynamicConditions: z.array(
    z.object({
      type: z.union([z.literal('include'), z.literal('exclude')]),
      isFuzzySearchEnabled: z.boolean(),
      srcAppFieldCode: z.string(),
      dstAppFieldCode: z.string(),
    })
  ),
});
const PluginConfigV8Schema = z.object({
  version: z.literal(8),
  common: z.object({}),
  conditions: z.array(PluginConditionV8Schema),
});

const PluginConditionV9Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  /**
   * 絞り込み条件として、完全にフリーワードで指定するか、簡易的なモードを使用するかを指定します。
   */
  filterMode: z.union([z.literal('freeWord'), z.literal('simple')]),
  filterQuery: z.string(),
  filterConditions: z.array(
    z.object({
      fieldCode: z.string(),
      operator: SortingOperatorSchema,
      value: z.union([
        z.object({ type: z.literal('single'), value: z.string() }),
        z.object({ type: z.literal('multi'), value: z.array(z.string()) }),
      ]),
    })
  ),
  /** 絞り込み条件として、and検索かor検索どちらを利用するかを制御する */
  filterConditionType: z.union([z.literal('and'), z.literal('or')]),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string() })),
  isAutoCompletionEnabled: z.boolean(),
  dynamicConditions: z.array(
    z.object({
      type: z.union([z.literal('include'), z.literal('exclude')]),
      isFuzzySearchEnabled: z.boolean(),
      srcAppFieldCode: z.string(),
      dstAppFieldCode: z.string(),
    })
  ),
  /** `true`の場合、フェールソフト機能を有効にする */
  isFailSoftEnabled: z.boolean(),
});
const PluginConfigV9Schema = z.object({
  version: z.literal(9),
  common: z.object({}),
  conditions: z.array(PluginConditionV9Schema),
});

const PluginConditionV10Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string(), disabled: z.boolean() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  /**
   * 絞り込み条件として、完全にフリーワードで指定するか、簡易的なモードを使用するかを指定します。
   */
  filterMode: z.union([z.literal('freeWord'), z.literal('simple')]),
  filterQuery: z.string(),
  filterConditions: z.array(
    z.object({
      fieldCode: z.string(),
      operator: SortingOperatorSchema,
      value: z.union([
        z.object({ type: z.literal('single'), value: z.string() }),
        z.object({ type: z.literal('multi'), value: z.array(z.string()) }),
      ]),
    })
  ),
  /** 絞り込み条件として、and検索かor検索どちらを利用するかを制御する */
  filterConditionType: z.union([z.literal('and'), z.literal('or')]),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string(), disabled: z.boolean() })),
  isAutoCompletionEnabled: z.boolean(),
  dynamicConditions: z.array(
    z.object({
      type: z.union([z.literal('include'), z.literal('exclude')]),
      isFuzzySearchEnabled: z.boolean(),
      srcAppFieldCode: z.string(),
      dstAppFieldCode: z.string(),
    })
  ),
  /** `true`の場合、フェールソフト機能を有効にする */
  isFailSoftEnabled: z.boolean(),
});
const PluginConfigV10Schema = z.object({
  version: z.literal(10),
  common: z.object({}),
  conditions: z.array(PluginConditionV10Schema),
});

/**
 * ルックアップの有効・無効を動的に切り替える条件の演算子
 */
export const LookupToggleOperatorSchema = z.union([
  /** フィールド値が指定値と等しい */
  z.literal('equal'),
  /** フィールド値が指定値と等しくない */
  z.literal('notEqual'),
  /** フィールド値が指定値を含む */
  z.literal('contains'),
  /** フィールド値が指定値を含まない */
  z.literal('notContains'),
]);
export type LookupToggleOperator = z.infer<typeof LookupToggleOperatorSchema>;

export const DynamicConditionTypeSchema = z.union([
  z.literal('equal'),
  z.literal('notEqual'),
  z.literal('include'),
  z.literal('exclude'),
  z.literal('dateAfter'),
  z.literal('dateAfterOrEqual'),
  z.literal('dateBefore'),
  z.literal('dateBeforeOrEqual'),
  z.literal('greater'),
  z.literal('greaterOrEqual'),
  z.literal('less'),
  z.literal('lessOrEqual'),
]);

const PluginDynamicConditionV12Schema = z.object({
  type: DynamicConditionTypeSchema,
  conditionType: z.union([z.literal('appField'), z.literal('insubtableField')]),
  srcAppFieldCode: z.string(),
  dstAppFieldCode: z.string(),
  dstAppInsubtableFieldCode: z.string(),
});

const PluginConditionV11Schema = z.object({
  id: z.string(),
  srcAppId: z.string(),
  srcField: z.string(),
  dstField: z.string(),
  copies: z.array(z.object({ from: z.string(), to: z.string(), disabled: z.boolean() })),
  enablesCache: z.boolean(),
  enablesValidation: z.boolean(),
  autoLookup: z.boolean(),
  saveAndLookup: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  srcSpaceId: z.string().nullable(),
  isSrcAppGuestSpace: z.boolean(),
  type: z.union([z.literal('single'), z.literal('subtable')]),
  displayFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      isLookupField: z.boolean(),
    })
  ),
  sortCriteria: z.array(
    z.object({
      fieldCode: z.string(),
      order: z.union([z.literal('asc'), z.literal('desc')]),
    })
  ),
  filterMode: z.union([z.literal('freeWord'), z.literal('simple')]),
  filterQuery: z.string(),
  filterConditions: z.array(
    z.object({
      fieldCode: z.string(),
      operator: SortingOperatorSchema,
      value: z.union([
        z.object({ type: z.literal('single'), value: z.string() }),
        z.object({ type: z.literal('multi'), value: z.array(z.string()) }),
      ]),
    })
  ),
  filterConditionType: z.union([z.literal('and'), z.literal('or')]),
  dstSubtableFieldCode: z.string(),
  dstInsubtableFieldCode: z.string(),
  insubtableCopies: z.array(z.object({ from: z.string(), to: z.string(), disabled: z.boolean() })),
  isAutoCompletionEnabled: z.boolean(),
  dynamicConditions: z.array(
    z.object({
      type: z.union([z.literal('include'), z.literal('exclude')]),
      isFuzzySearchEnabled: z.boolean(),
      srcAppFieldCode: z.string(),
      dstAppFieldCode: z.string(),
    })
  ),
  isFailSoftEnabled: z.boolean(),
  /** `true`の場合、ルックアップの有効・無効を動的に切り替える機能を有効にする */
  isLookupToggleEnabled: z.boolean(),
  /** ルックアップの有効・無効を動的に切り替える条件 */
  lookupToggleRules: z.array(
    z.object({
      /** 条件に使用するフィールドコード */
      fieldCode: z.string(),
      /** 比較演算子 */
      operator: LookupToggleOperatorSchema,
      /** 比較する値 */
      value: z.string(),
    })
  ),
});
const PluginConfigV11Schema = z.object({
  version: z.literal(11),
  common: z.object({}),
  conditions: z.array(PluginConditionV11Schema),
});

const PluginConditionV12Schema = PluginConditionV11Schema.omit({ dynamicConditions: true }).extend({
  dynamicConditions: z.array(PluginDynamicConditionV12Schema),
});
const PluginConfigV12Schema = z.object({
  version: z.literal(12),
  common: z.object({}),
  conditions: z.array(PluginConditionV12Schema),
});

const PluginConditionV13Schema = PluginConditionV12Schema.extend({
  /** コピー元レコードの選択ダイアログにおける、1ページあたりの表示件数 */
  paginationChunk: z.number(),
});
const PluginConfigV13Schema = z.object({
  version: z.literal(13),
  common: z.object({}),
  conditions: z.array(PluginConditionV13Schema),
});

/**
 * バージョン14
 *
 * - enablesPersistentCache を追加
 *   - enablesCache(高速化: メモリ内キャッシュ)とは独立に、レコードをIndexedDBへ
 *     永続化するかどうかを制御する。true の場合のみ、ブラウザ再起動後も残る
 *     永続キャッシュと裏側での差分同期(追加のAPI呼び出し)を行う。
 *   - 既存ユーザーの挙動を変えないため、マイグレーション時は false にする
 */
const PluginConditionV14Schema = PluginConditionV13Schema.extend({
  /** trueの場合、レコードをIndexedDBに永続化する(enablesCacheとは独立した設定) */
  enablesPersistentCache: z.boolean(),
});
const PluginConfigV14Schema = z.object({
  version: z.literal(14),
  common: z.object({}),
  conditions: z.array(PluginConditionV14Schema),
});

export type PluginConfig = z.infer<typeof PluginConfigV14Schema>;
export type PluginCommonConfig = PluginConfig['common'];
export type PluginCondition = PluginConfig['conditions'][number];

export const LatestPluginConditionSchema = PluginConditionV14Schema;

const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
  PluginConfigV4Schema,
  PluginConfigV5Schema,
  PluginConfigV6Schema,
  PluginConfigV7Schema,
  PluginConfigV8Schema,
  PluginConfigV9Schema,
  PluginConfigV10Schema,
  PluginConfigV11Schema,
  PluginConfigV12Schema,
  PluginConfigV13Schema,
  PluginConfigV14Schema,
]);

/**
 * 🔌 過去全てのバージョンを含むプラグインの設定情報
 *
 * 設定情報は各ユーザーのkintoneに格納されるため、必ずしも最新バージョンの設定情報が格納されているとは限りません。
 * そのため、設定情報を復元する際には、全てのバージョンに対応した型を使用する必要があります。
 */
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;
