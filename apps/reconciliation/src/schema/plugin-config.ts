import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

export const CompareTypeSchema = z.enum(['number', 'date', 'text']);
export type CompareType = z.infer<typeof CompareTypeSchema>;

export const NumberToleranceModeSchema = z.enum(['none', 'absolute', 'percentage']);
export type NumberToleranceMode = z.infer<typeof NumberToleranceModeSchema>;

export const CompareAggregationSchema = z.enum(['sum', 'first', 'count']);
export type CompareAggregation = z.infer<typeof CompareAggregationSchema>;

export const DuplicateKeyModeSchema = z.enum(['aggregate', 'detect_duplicate']);
export type DuplicateKeyMode = z.infer<typeof DuplicateKeyModeSchema>;

export const KeyMappingSchema = z.object({
  id: z.string(),
  sourceFieldCode: z.string(),
  targetFieldCode: z.string(),
});
export type KeyMapping = z.infer<typeof KeyMappingSchema>;

export const KeyNormalizationSchema = z.object({
  trim: z.boolean(),
  ignoreCase: z.boolean(),
  normalizeWidth: z.boolean(),
});
export type KeyNormalization = z.infer<typeof KeyNormalizationSchema>;

export const CompareFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  sourceFieldCode: z.string(),
  targetFieldCode: z.string(),
  compareType: CompareTypeSchema,
  numberToleranceMode: NumberToleranceModeSchema,
  numberToleranceValue: z.number().min(0),
  dateToleranceDays: z.number().int().min(0),
  ignoreCase: z.boolean(),
  ignoreWhitespace: z.boolean(),
  ignoreWidth: z.boolean(),
  aggregation: CompareAggregationSchema,
});
export type CompareField = z.infer<typeof CompareFieldSchema>;

export const HistorySaveConfigSchema = z.object({
  enabled: z.boolean(),
  appId: z.string(),
  executedAtFieldCode: z.string(),
  conditionNameFieldCode: z.string(),
  totalCountFieldCode: z.string(),
  matchedCountFieldCode: z.string(),
  withinToleranceCountFieldCode: z.string(),
  mismatchCountFieldCode: z.string(),
  valueMismatchCountFieldCode: z.string(),
  sourceOnlyCountFieldCode: z.string(),
  targetOnlyCountFieldCode: z.string(),
  totalDiffAmountFieldCode: z.string(),
  summaryTextFieldCode: z.string(),
});
export type HistorySaveConfig = z.infer<typeof HistorySaveConfigSchema>;

export const WritebackConfigSchema = z.object({
  enabled: z.boolean(),
  statusFieldCode: z.string(),
  diffFieldCode: z.string(),
  reconciledAtFieldCode: z.string(),
  labelMatched: z.string(),
  labelWithinTolerance: z.string(),
  labelMismatch: z.string(),
  labelSourceOnly: z.string(),
  labelDuplicate: z.string(),
});
export type WritebackConfig = z.infer<typeof WritebackConfigSchema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 照合ルール名 */
  name: z.string(),
  /** 表示先のカスタムビューID */
  viewId: z.string(),
  /** 自アプリ（照合元）の表示ラベル */
  sourceLabel: z.string(),
  /** 照合先アプリID */
  targetAppId: z.string(),
  /** 照合先アプリの表示ラベル */
  targetLabel: z.string(),
  /** 照合先アプリの絞り込みクエリ（任意） */
  targetQuery: z.string(),
  /** 照合キーのマッピング（複合キー対応） */
  keyMappings: z.array(KeyMappingSchema),
  /** キー正規化設定 */
  keyNormalization: KeyNormalizationSchema,
  /** 同一キーの複数レコード時の扱い */
  duplicateKeyMode: DuplicateKeyModeSchema,
  /** 比較項目設定 */
  compareFields: z.array(CompareFieldSchema),
  /** 補助表示する自アプリフィールド */
  sourceDisplayFieldCodes: z.array(z.string()),
  /** 補助表示する照合先アプリフィールド */
  targetDisplayFieldCodes: z.array(z.string()),
  /** 初期表示で不一致のみに絞り込むか */
  defaultShowOnlyDiscrepancies: z.boolean(),
  /** 照合履歴アプリへの保存設定 */
  historySave: HistorySaveConfigSchema,
  /** 自アプリへの結果書き戻し設定 */
  writeback: WritebackConfigSchema,
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const createKeyMapping = (): KeyMapping => ({
  id: nanoid(),
  sourceFieldCode: '',
  targetFieldCode: '',
});

export const createCompareField = (): CompareField => ({
  id: nanoid(),
  label: '',
  sourceFieldCode: '',
  targetFieldCode: '',
  compareType: 'number',
  numberToleranceMode: 'none',
  numberToleranceValue: 0,
  dateToleranceDays: 0,
  ignoreCase: true,
  ignoreWhitespace: true,
  ignoreWidth: true,
  aggregation: 'sum',
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  name: '',
  viewId: '',
  sourceLabel: '',
  targetAppId: '',
  targetLabel: '',
  targetQuery: '',
  keyMappings: [createKeyMapping()],
  keyNormalization: {
    trim: true,
    ignoreCase: false,
    normalizeWidth: true,
  },
  duplicateKeyMode: 'aggregate',
  compareFields: [createCompareField()],
  sourceDisplayFieldCodes: [],
  targetDisplayFieldCodes: [],
  defaultShowOnlyDiscrepancies: true,
  historySave: {
    enabled: false,
    appId: '',
    executedAtFieldCode: '',
    conditionNameFieldCode: '',
    totalCountFieldCode: '',
    matchedCountFieldCode: '',
    withinToleranceCountFieldCode: '',
    mismatchCountFieldCode: '',
    valueMismatchCountFieldCode: '',
    sourceOnlyCountFieldCode: '',
    targetOnlyCountFieldCode: '',
    totalDiffAmountFieldCode: '',
    summaryTextFieldCode: '',
  },
  writeback: {
    enabled: false,
    statusFieldCode: '',
    diffFieldCode: '',
    reconciledAtFieldCode: '',
    labelMatched: '一致',
    labelWithinTolerance: '許容誤差内',
    labelMismatch: '不一致',
    labelSourceOnly: '照合先なし',
    labelDuplicate: 'キー重複',
  },
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  return createConfig();
};
