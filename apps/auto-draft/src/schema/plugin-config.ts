import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── 定数・境界値 ─────────────────────────

export const AUTO_SAVE_INTERVAL_MIN_SEC = 3;
export const AUTO_SAVE_INTERVAL_MAX_SEC = 300;
export const DEFAULT_AUTO_SAVE_INTERVAL_SEC = 15;

export const RETENTION_DAYS_MIN = 1;
export const RETENTION_DAYS_MAX = 90;
export const DEFAULT_RETENTION_DAYS = 7;

export const MAX_DRAFTS_MIN = 5;
export const MAX_DRAFTS_MAX = 500;
export const DEFAULT_MAX_DRAFTS = 50;

// ─── 列挙スキーマ ─────────────────────────

/** レコード再利用時の下書き扱い */
export const ReuseModeSchema = z.enum(['ignore', 'separate']);
export type ReuseMode = z.infer<typeof ReuseModeSchema>;

/** 保存対象フィールドの指定方式 */
export const FieldScopeModeSchema = z.enum(['exclude', 'include']);
export type FieldScopeMode = z.infer<typeof FieldScopeModeSchema>;

/** 下書き検出時の復元方式 */
export const RestoreModeSchema = z.enum(['banner', 'dialog', 'auto']);
export type RestoreMode = z.infer<typeof RestoreModeSchema>;

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotaiストア管理用） */
  id: z.string().min(1),

  // 1. 対象画面
  /** レコード作成画面で有効にする */
  enableOnCreate: z.boolean(),
  /** レコード編集画面で有効にする */
  enableOnEdit: z.boolean(),
  /** モバイル画面でも有効にする */
  enableOnMobile: z.boolean(),
  /** レコード再利用時の扱い（ignore: 対象外 / separate: 専用スロットで保存） */
  reuseMode: ReuseModeSchema,

  // 2. 保存タイミング
  /** 定期自動保存の間隔（秒） */
  autoSaveIntervalSeconds: z
    .number()
    .int()
    .min(AUTO_SAVE_INTERVAL_MIN_SEC)
    .max(AUTO_SAVE_INTERVAL_MAX_SEC),
  /** 入力停止時の自動保存（デバウンス）を有効にする */
  enableDebounceSave: z.boolean(),
  /** タブ切替・画面離脱時の即時保存を有効にする */
  enableVisibilitySave: z.boolean(),

  // 3. 対象フィールド
  /** 全フィールド（除外指定）か、指定フィールドのみ対象か */
  fieldScopeMode: FieldScopeModeSchema,
  /** 除外または対象のフィールドコード一覧 */
  targetFieldCodes: z.array(z.string()),
  /** ルックアップフィールド復元時に自動再取得する */
  enableLookupRefresh: z.boolean(),

  // 4. 復元動作
  /** 下書き検出時の復元方式（リビジョン競合時は設定に関わらず確認UIへフォールバック） */
  restoreMode: RestoreModeSchema,

  // 5. 保存期間・上限
  /** 下書きの保持期間（日） */
  retentionDays: z.number().int().min(RETENTION_DAYS_MIN).max(RETENTION_DAYS_MAX),
  /** 1アプリあたりの最大保持件数 */
  maxDraftsPerApp: z.number().int().min(MAX_DRAFTS_MIN).max(MAX_DRAFTS_MAX),

  // 6. 表示設定
  /** 編集中に保存ステータスバーを表示する */
  showStatusBar: z.boolean(),
  /** レコード一覧画面に下書き件数バッジを表示する */
  showIndexBadge: z.boolean(),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema).min(1),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig =
  | PluginConfigV1
  | {
      version?: number;
      conditions?: Array<Partial<PluginConditionV1>>;
    };

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  enableOnCreate: true,
  enableOnEdit: true,
  enableOnMobile: true,
  reuseMode: 'ignore',
  autoSaveIntervalSeconds: DEFAULT_AUTO_SAVE_INTERVAL_SEC,
  enableDebounceSave: true,
  enableVisibilitySave: true,
  fieldScopeMode: 'exclude',
  targetFieldCodes: [],
  enableLookupRefresh: true,
  restoreMode: 'banner',
  retentionDays: DEFAULT_RETENTION_DAYS,
  maxDraftsPerApp: DEFAULT_MAX_DRAFTS,
  showStatusBar: true,
  showIndexBadge: true,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

function normalizeCondition(raw: unknown): PluginCondition {
  const base = getNewCondition();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id : base.id;
  const targetFieldCodes = Array.isArray(obj.targetFieldCodes)
    ? Array.from(
        new Set(
          obj.targetFieldCodes
            .filter((code): code is string => typeof code === 'string')
            .map((code) => code.trim())
            .filter((code) => code.length > 0)
        )
      )
    : base.targetFieldCodes;

  return {
    id,
    enableOnCreate:
      typeof obj.enableOnCreate === 'boolean' ? obj.enableOnCreate : base.enableOnCreate,
    enableOnEdit: typeof obj.enableOnEdit === 'boolean' ? obj.enableOnEdit : base.enableOnEdit,
    enableOnMobile:
      typeof obj.enableOnMobile === 'boolean' ? obj.enableOnMobile : base.enableOnMobile,
    reuseMode: ReuseModeSchema.safeParse(obj.reuseMode).success
      ? (obj.reuseMode as ReuseMode)
      : base.reuseMode,
    autoSaveIntervalSeconds: clampInt(
      obj.autoSaveIntervalSeconds,
      AUTO_SAVE_INTERVAL_MIN_SEC,
      AUTO_SAVE_INTERVAL_MAX_SEC,
      base.autoSaveIntervalSeconds
    ),
    enableDebounceSave:
      typeof obj.enableDebounceSave === 'boolean'
        ? obj.enableDebounceSave
        : base.enableDebounceSave,
    enableVisibilitySave:
      typeof obj.enableVisibilitySave === 'boolean'
        ? obj.enableVisibilitySave
        : base.enableVisibilitySave,
    fieldScopeMode: FieldScopeModeSchema.safeParse(obj.fieldScopeMode).success
      ? (obj.fieldScopeMode as FieldScopeMode)
      : base.fieldScopeMode,
    targetFieldCodes,
    enableLookupRefresh:
      typeof obj.enableLookupRefresh === 'boolean'
        ? obj.enableLookupRefresh
        : base.enableLookupRefresh,
    restoreMode: RestoreModeSchema.safeParse(obj.restoreMode).success
      ? (obj.restoreMode as RestoreMode)
      : base.restoreMode,
    retentionDays: clampInt(
      obj.retentionDays,
      RETENTION_DAYS_MIN,
      RETENTION_DAYS_MAX,
      base.retentionDays
    ),
    maxDraftsPerApp: clampInt(
      obj.maxDraftsPerApp,
      MAX_DRAFTS_MIN,
      MAX_DRAFTS_MAX,
      base.maxDraftsPerApp
    ),
    showStatusBar: typeof obj.showStatusBar === 'boolean' ? obj.showStatusBar : base.showStatusBar,
    showIndexBadge:
      typeof obj.showIndexBadge === 'boolean' ? obj.showIndexBadge : base.showIndexBadge,
  };
}

/**
 * 過去バージョンや部分欠損を含む設定を最新スキーマへ安全にマイグレーションする。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }

  if (
    !config ||
    typeof config !== 'object' ||
    !Array.isArray(config.conditions) ||
    config.conditions.length === 0
  ) {
    return createConfig();
  }

  return {
    version: 1,
    conditions: [normalizeCondition(config.conditions[0])],
  };
};
