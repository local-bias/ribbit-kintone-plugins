import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── 共通 ──────────────────────────────

/** カラム（ステータス値）ごとの色マッピング */
export const ColumnColorSchema = z.object({
  /** ステータスの値 */
  value: z.string(),
  /** カラムヘッダーの色 */
  color: z.string(),
});

export type ColumnColor = z.infer<typeof ColumnColorSchema>;

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** メモ（条件名） */
  memo: z.string(),
  /** 対象カスタムビューのID */
  viewId: z.string(),
  /** カード表示名フィールド（SINGLE_LINE_TEXT / MULTI_LINE_TEXT） */
  titleFieldCode: z.string(),
  /** カンバンのカラムに使用するフィールド（DROP_DOWN / RADIO_BUTTON / STATUS / SINGLE_LINE_TEXT） */
  statusFieldCode: z.string(),
  /** 担当者フィールド（USER_SELECT、任意 — カードにアバター表示） */
  assigneeFieldCode: z.string(),
  /** カードの説明文フィールド（MULTI_LINE_TEXT / SINGLE_LINE_TEXT / RICH_TEXT、任意） */
  descriptionFieldCode: z.string(),
  /** カラム色設定 */
  columnColors: z.array(ColumnColorSchema),
  /** カードに追加表示するフィールドコード一覧 */
  cardDisplayFieldCodes: z.array(z.string()),
  /** 1列あたりの最大表示件数（0 = 無制限） */
  wipLimit: z.number(),
  /** カード並び順フィールド（NUMBER、任意） */
  sortFieldCode: z.string(),
  /** 2階層カラムのグループ化フィールド（DROP_DOWN / RADIO_BUTTON / SINGLE_LINE_TEXT、任意） */
  columnGroupFieldCode: z.string(),
});

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: z.object({ memo: z.string() }),
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;
export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── V2 ────────────────────────────────

/**
 * V2 で追加されたプロパティ:
 * - `deadlineFieldCode`: 期限フィールド（DATE / DATETIME、任意）
 * - `priorityFieldCode`: 優先度フィールド（DROP_DOWN / RADIO_BUTTON、任意）
 * - `priorityColors`: 優先度ごとの色マッピング
 */
export const PluginConditionV2Schema = PluginConditionV1Schema.extend({
  /** 期限フィールド（DATE / DATETIME、任意 — カードに期限バッジ表示） */
  deadlineFieldCode: z.string(),
  /** 優先度フィールド（DROP_DOWN / RADIO_BUTTON、任意 — カードに優先度バッジ表示） */
  priorityFieldCode: z.string(),
  /** 優先度ごとの色マッピング */
  priorityColors: z.array(ColumnColorSchema),
});

export const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  common: z.object({ memo: z.string() }),
  conditions: z.array(PluginConditionV2Schema),
});

export type PluginConditionV2 = z.infer<typeof PluginConditionV2Schema>;
export type PluginConfigV2 = z.infer<typeof PluginConfigV2Schema>;

// ─── V3 ────────────────────────────────

export const RecordCreateModeSchema = z.enum(['simple', 'standard']);

/**
 * V3 で追加されたプロパティ:
 * - `recordCreateMode`: レコード新規作成時の動作モード
 */
export const PluginConditionV3Schema = PluginConditionV2Schema.extend({
  /** レコード新規作成時の動作モード */
  recordCreateMode: RecordCreateModeSchema,
});

export const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  common: z.object({ memo: z.string() }),
  conditions: z.array(PluginConditionV3Schema),
});

export type PluginConditionV3 = z.infer<typeof PluginConditionV3Schema>;
export type PluginConfigV3 = z.infer<typeof PluginConfigV3Schema>;

// ─── 共通型定義 ──────────────────────────────────────

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
]);

/** 最新バージョンの条件スキーマ */
export const LatestPluginConditionSchema = PluginConditionV3Schema;

export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;
export type PluginConfig = PluginConfigV3;
export type PluginCondition = PluginConditionV3;
export type RecordCreateMode = PluginCondition['recordCreateMode'];

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  viewId: '',
  titleFieldCode: '',
  statusFieldCode: '',
  assigneeFieldCode: '',
  descriptionFieldCode: '',
  columnColors: [],
  cardDisplayFieldCodes: [],
  wipLimit: 0,
  sortFieldCode: '',
  columnGroupFieldCode: '',
  deadlineFieldCode: '',
  priorityFieldCode: '',
  priorityColors: [],
  recordCreateMode: 'standard',
});

export const createConfig = (): PluginConfig => ({
  version: 3,
  common: { memo: '' },
  conditions: [getNewCondition()],
});

/** V1 → V2 マイグレーション：追加プロパティをデフォルト値で補完 */
const migrateV1ToV2 = (config: PluginConfigV1): PluginConfigV2 => ({
  version: 2,
  common: config.common,
  conditions: config.conditions.map((condition) => ({
    ...condition,
    deadlineFieldCode: '',
    priorityFieldCode: '',
    priorityColors: [],
  })),
});

/** V2 → V3 マイグレーション：既存設定は従来動作を維持する */
const migrateV2ToV3 = (config: PluginConfigV2): PluginConfigV3 => ({
  version: 3,
  common: config.common,
  conditions: config.conditions.map((condition) => ({
    ...condition,
    recordCreateMode: 'simple',
  })),
});

export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  switch (anyConfig.version) {
    case 1:
      return migrateConfig(migrateV1ToV2(anyConfig));
    case 2:
      return migrateConfig(migrateV2ToV3(anyConfig));
    case 3:
      return anyConfig;
  }
};
