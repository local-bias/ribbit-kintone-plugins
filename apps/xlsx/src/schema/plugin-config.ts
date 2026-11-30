import { z } from 'zod';

/**
 * 構造共通化前のプラグイン設定スキーマ
 */
export const PluginConfigV0Schema = z.object({
  allRecords: z.boolean(),
  allFields: z.boolean(),
  union: z.boolean(),
  fileNameTemplate: z.string(),
  sheetName: z.string(),
  dateAsExcel: z.boolean(),
});
export type PluginConfigV0 = z.infer<typeof PluginConfigV0Schema>;

export const PluginConditionV1Schema = z.object({
  /**
   * プラグイン設定を一意に識別するためのID
   * 設定の並び替えに使用されます
   */
  id: z.string(),
  allRecords: z.boolean(),
  allFields: z.boolean(),
  union: z.boolean(),
  fileNameTemplate: z.string(),
  sheetName: z.string(),
  dateAsExcel: z.boolean(),
  /**
   * 表示する一覧を制限するか
   * `true`の場合、`targetViews`で指定された一覧のみが表示されます
   * `false`の場合、全ての一覧が表示されます
   */
  targetViewsEnabled: z.boolean(),
  /**
   * 表示する一覧のIDの配列
   * `targetViewsEnabled`が`true`の場合にのみ使用されます
   */
  targetViews: z.array(z.string()),
  /**
   * 出力するフィールドを個別に設定するか
   * `true`の場合、`targetFields`で指定されたフィールドのみが出力されます
   * `false`の場合、表示中の一覧の全てのフィールドが出力されます
   */
  targetFieldsEnabled: z.boolean(),
  /**
   * 出力するフィールドのコードの配列
   * `targetFieldsEnabled`が`true`の場合にのみ使用されます
   */
  targetFields: z.array(z.object({ id: z.string(), fieldCode: z.string() })),
});

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: z.object({}),
  conditions: z.array(PluginConditionV1Schema),
});

export const MultiplePresetDisplayModeSchema = z.enum(['dropdown', 'buttons']);
export type MultiplePresetDisplayMode = z.infer<typeof MultiplePresetDisplayModeSchema>;

export const PluginCommonConfigV2Schema = z.object({
  /**
   * 同じ一覧に2つ以上の設定が一致した場合の表示方法
   * - `dropdown`: 1つのボタンからドロップダウンメニューで選択
   * - `buttons`: 一致した設定ごとにボタンを横並びで表示
   */
  multiplePresetDisplayMode: MultiplePresetDisplayModeSchema,
});

export const PluginConditionV2Schema = PluginConditionV1Schema.extend({
  /**
   * プリセット名（一覧画面のドロップダウンメニューやボタンの表示名）
   */
  label: z.string(),
});

export const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  common: PluginCommonConfigV2Schema,
  conditions: z.array(PluginConditionV2Schema),
});

export const SheetSplitDateUnitSchema = z.enum(['yearMonth', 'year', 'date']);
export type SheetSplitDateUnit = z.infer<typeof SheetSplitDateUnitSchema>;

export const SheetSplitMultiValueModeSchema = z.enum(['split', 'join']);
export type SheetSplitMultiValueMode = z.infer<typeof SheetSplitMultiValueModeSchema>;

export const SheetSplitSortOrderSchema = z.enum(['asc', 'desc', 'appearance']);
export type SheetSplitSortOrder = z.infer<typeof SheetSplitSortOrderSchema>;

export const PluginConditionV3Schema = PluginConditionV2Schema.extend({
  /**
   * 特定フィールドの値ごとにシートを自動分割するか
   */
  sheetSplitEnabled: z.boolean(),
  /**
   * シート分割のキーとなるフィールドコード
   */
  sheetSplitFieldCode: z.string(),
  /**
   * 日付・日時系フィールドで分割する場合の集計単位
   * - `yearMonth`: 年月別 (YYYY-MM)
   * - `year`: 年別 (YYYY)
   * - `date`: 日別 (YYYY-MM-DD)
   */
  sheetSplitDateUnit: SheetSplitDateUnitSchema,
  /**
   * 複数値フィールド（ユーザー選択・組織選択・チェックボックス等）で分割する場合の扱い
   * - `split`: 選択されている値ごとに各シートへ振り分け（レコードは該当する各シートに出力）
   * - `join`: 選択されている値を結合して1つのシートにまとめる（レコードを重複出力しない）
   */
  sheetSplitMultiValueMode: SheetSplitMultiValueModeSchema,
  /**
   * 分割されたシートの並び順
   * - `asc`: 昇順
   * - `desc`: 降順
   * - `appearance`: レコードの出現順
   */
  sheetSplitSortOrder: SheetSplitSortOrderSchema,
  /**
   * 分割キーフィールドの値が空のレコードをまとめるシート名
   */
  sheetSplitEmptyLabel: z.string(),
  /**
   * 全レコードをまとめたシートを先頭に追加するか
   */
  sheetSplitIncludeAllSheet: z.boolean(),
});

export const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  common: PluginCommonConfigV2Schema,
  conditions: z.array(PluginConditionV3Schema),
});
type PluginConfigV3 = z.infer<typeof PluginConfigV3Schema>;

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
]);

export const LatestPluginConditionSchema = PluginConditionV3Schema;

/** 🔌 プラグインがアプリ単位で保存する設定情報 */
export type PluginConfig = PluginConfigV3;

/** 🔌 プラグインの共通設定 */
export type PluginCommonConfig = PluginConfig['common'];

/** 🔌 プラグインの詳細設定 */
export type PluginCondition = PluginConfig['conditions'][number];

/** 🔌 過去全てのバージョンを含むプラグインの設定情報 */
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;
