import type { FieldConditionValue } from '@repo/utils/kintone-condition';
import { z } from 'zod';

export type { FieldConditionValue };

/**
 * 複数の適用条件の結合方法
 * - `and`: すべての条件を満たす場合にこの計算を適用
 * - `or`: いずれかの条件を満たす場合にこの計算を適用
 */
export const ConditionLogicSchema = z.enum(['and', 'or']);
export type ConditionLogic = z.infer<typeof ConditionLogicSchema>;

/**
 * いずれの計算の適用条件にも一致しなかった場合の対象フィールドの扱い
 * - `keep`: 対象フィールドの値を変更しない（一括更新ではスキップ）
 * - `clear`: 対象フィールドの値を空にする
 */
export const UnmatchedBehaviorSchema = z.enum(['keep', 'clear']);
export type UnmatchedBehavior = z.infer<typeof UnmatchedBehaviorSchema>;

const FieldIdentifierSchema = z.object({
  fieldCode: z.string(),
  subtableCode: z.string().optional(),
});

const NoValueConditionSchema = FieldIdentifierSchema.extend({
  conditionType: z.enum(['always', 'empty', 'full']),
});

const GeneralValueConditionSchema = FieldIdentifierSchema.extend({
  conditionType: z.enum([
    'equal',
    'notEqual',
    'greaterOrEqual',
    'greater',
    'lessOrEqual',
    'less',
    'includes',
    'notIncludes',
  ]),
  conditionValue: z.string(),
});

const DateValueConditionSchema = FieldIdentifierSchema.extend({
  conditionType: z.enum([
    'dateEqual',
    'dateNotEqual',
    'dateBefore',
    'dateBeforeOrEqual',
    'dateAfter',
    'dateAfterOrEqual',
  ]),
  dateValueType: z.enum(['fixed', 'relative', 'preset']),
  dateValue: z.string(),
  dateRelativeValue: z.string(),
  dateRelativeUnit: z.enum(['day', 'month', 'year']),
  datePreset: z.enum([
    'today',
    'yesterday',
    'tomorrow',
    'lastWeek',
    'thisWeek',
    'nextWeek',
    'lastMonth',
    'thisMonth',
    'nextMonth',
    'lastYear',
    'thisYear',
    'nextYear',
  ]),
});

const SelectValueConditionSchema = FieldIdentifierSchema.extend({
  conditionType: z.enum(['selectIncludes', 'selectNotIncludes']),
  conditionValue: z.string(),
});

/** `FieldConditionValue` を厳密に検証する Zod スキーマ */
const FieldConditionValueSchema: z.ZodType<FieldConditionValue> = z.union([
  NoValueConditionSchema,
  GeneralValueConditionSchema,
  DateValueConditionSchema,
  SelectValueConditionSchema,
]);

const AdjustmentSchema = z.object({
  target: z.enum(['year', 'month', 'day', 'hour', 'minute', 'second']),
  type: z.enum(['add', 'subtract', 'start', 'end']),
  basisType: z.enum(['static', 'field']),
  basisFieldCode: z.string(),
  staticValue: z.number(),
});

const PluginConditionV1Schema = z.object({
  targetFieldCode: z.string(),
  isTargetFieldDisabled: z.boolean(),
  basisType: z.enum(['currentDate', 'field']),
  basisFieldCode: z.string(),
  adjustments: z.array(
    z.object({
      target: z.enum(['year', 'month', 'day', 'hour', 'minute', 'second']),
      type: z.enum(['add', 'subtract', 'start', 'end']),
      basisType: z.enum(['static', 'field']),
      basisFieldCode: z.string(),
      staticValue: z.number(),
    })
  ),
});
const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

const PluginConditionV2Schema = z.object({
  // - 追加のプロパティ -----------------------------------------------
  /**
   * `true`の場合、一覧のレコードを一括更新するボタンを表示する
   * @defaultValue `false`
   */
  isBulkUpdateButtonVisible: z.boolean(),
  /**
   * `true`の場合、一括更新ボタンを使用できるユーザーを制御する
   *
   * @defaultValue `false`
   */
  isBulkUpdateButtonVisibleForSpecificEntities: z.boolean(),
  /**
   * 一括更新ボタンを表示するエンティティ(ユーザー、グループ、組織)のタイプとコードの配列
   */
  visibleFor: z.array(
    z.object({
      /**
       * エンティティのタイプ
       *
       * - `user`: ユーザー
       * - `group`: グループ
       * - `organization`: 組織
       */
      type: z.enum(['user', 'group', 'organization']),
      /**
       * エンティティのコード
       */
      code: z.string(),
    })
  ),
  // - 引き続きのプロパティ -----------------------------------------------
  targetFieldCode: z.string(),
  isTargetFieldDisabled: z.boolean(),
  basisType: z.enum(['currentDate', 'field']),
  basisFieldCode: z.string(),
  adjustments: z.array(
    z.object({
      target: z.enum(['year', 'month', 'day', 'hour', 'minute', 'second']),
      type: z.enum(['add', 'subtract', 'start', 'end']),
      basisType: z.enum(['static', 'field']),
      basisFieldCode: z.string(),
      staticValue: z.number(),
    })
  ),
});
const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});

const PluginConditionV3Schema = z.object({
  // - 追加のプロパティ -----------------------------------------------
  id: z.string(),

  // - 引き続きのプロパティ -------------------------------------------
  targetFieldCode: z.string(),
  isTargetFieldDisabled: z.boolean(),
  basisType: z.enum(['currentDate', 'field']),
  basisFieldCode: z.string(),
  adjustments: z.array(
    z.object({
      target: z.enum(['year', 'month', 'day', 'hour', 'minute', 'second']),
      type: z.enum(['add', 'subtract', 'start', 'end']),
      basisType: z.enum(['static', 'field']),
      basisFieldCode: z.string(),
      staticValue: z.number(),
    })
  ),
  /**
   * `true`の場合、一覧のレコードを一括更新するボタンを表示する
   * @defaultValue `false`
   */
  isBulkUpdateButtonVisible: z.boolean(),
  /**
   * `true`の場合、一括更新ボタンを使用できるユーザーを制御する
   *
   * @defaultValue `false`
   */
  isBulkUpdateButtonVisibleForSpecificEntities: z.boolean(),
  /**
   * 一括更新ボタンを表示するエンティティ(ユーザー、グループ、組織)のタイプとコードの配列
   */
  visibleFor: z.array(
    z.object({
      /**
       * エンティティのタイプ
       *
       * - `user`: ユーザー
       * - `group`: グループ
       * - `organization`: 組織
       */
      type: z.enum(['user', 'group', 'organization']),
      /**
       * エンティティのコード
       */
      code: z.string(),
    })
  ),
});
const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  common: z.object({}),
  conditions: z.array(PluginConditionV3Schema),
});

const PluginConditionV4Schema = PluginConditionV3Schema.extend({
  /**
   * 対象フィールドがサブテーブル内にある場合のサブテーブルのフィールドコード。
   * トップレベルフィールドの場合は空文字 `''`。
   */
  targetSubtableCode: z.string(),
});
const PluginConfigV4Schema = z.object({
  version: z.literal(4),
  common: z.object({}),
  conditions: z.array(PluginConditionV4Schema),
});

/**
 * 1つの日付計算ルール。
 * `matchConditions` を満たす場合に、`basisType` / `basisFieldCode` / `adjustments` で日付を算出する。
 */
const DateCalculationV5Schema = z.object({
  /** 計算を一意に識別するID */
  id: z.string(),
  /** 計算のラベル（任意。未入力時は画面上で番号表示） */
  label: z.string(),
  /**
   * この計算を適用する条件（他フィールドの値による条件分岐）。
   * 空配列の場合は常に一致（無条件 / 既定の計算）として扱う。
   */
  matchConditions: z.array(FieldConditionValueSchema),
  /** 複数の適用条件の結合方法 */
  matchConditionLogic: ConditionLogicSchema,
  /** 基準となる日付の種類 */
  basisType: z.enum(['currentDate', 'field']),
  /** 基準となるフィールドのコード */
  basisFieldCode: z.string(),
  /** 基準日からの加減算・月初/月末などの調整ルール */
  adjustments: z.array(AdjustmentSchema),
});

const PluginConditionV5Schema = z.object({
  id: z.string(),
  targetFieldCode: z.string(),
  targetSubtableCode: z.string(),
  isTargetFieldDisabled: z.boolean(),
  /**
   * 複数の計算設定。上から順に適用条件を評価し、最初に一致した計算を実行する。
   */
  calculations: z.array(DateCalculationV5Schema).min(1),
  /**
   * いずれの計算の適用条件にも一致しなかった場合の対象フィールドの扱い。
   */
  unmatchedBehavior: UnmatchedBehaviorSchema,
  isBulkUpdateButtonVisible: z.boolean(),
  isBulkUpdateButtonVisibleForSpecificEntities: z.boolean(),
  visibleFor: z.array(
    z.object({
      type: z.enum(['user', 'group', 'organization']),
      code: z.string(),
    })
  ),
});
const PluginConfigV5Schema = z.object({
  version: z.literal(5),
  common: z.object({}),
  conditions: z.array(PluginConditionV5Schema),
});
type PluginConfigV5 = z.infer<typeof PluginConfigV5Schema>;

export type PluginConfig = PluginConfigV5;
export type PluginCondition = PluginConfig['conditions'][number];
export type DateCalculation = PluginCondition['calculations'][number];

export const LatestPluginConditionSchema = PluginConditionV5Schema;
export const LatestPluginConfigSchema = PluginConfigV5Schema;

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
  PluginConfigV4Schema,
  PluginConfigV5Schema,
]);

/**
 * 🔌 過去全てのバージョンを含むプラグインの設定情報
 *
 * 設定情報は各ユーザーのkintoneに格納されるため、必ずしも最新バージョンの設定情報が格納されているとは限りません。
 * そのため、設定情報を復元する際には、全てのバージョンに対応した型を使用する必要があります。
 */
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;

export type Adjustment = DateCalculation['adjustments'][number];
