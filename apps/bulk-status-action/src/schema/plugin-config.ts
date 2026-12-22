import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),
  /** 一覧画面のボタンに表示する名前（空の場合は既定の名前） */
  buttonLabel: z.string(),
  /** ボタンを表示する一覧を制限するかどうか */
  targetViewsEnabled: z.boolean(),
  /** ボタンを表示する一覧の ID */
  targetViews: z.array(z.string()),
  /** 一括実行できるアクションを制限するかどうか */
  allowedActionsEnabled: z.boolean(),
  /** 一括実行できるアクション名 */
  allowedActions: z.array(z.string()),
  /** 実行の前に対象件数の入力を求めるかどうか */
  countConfirmationRequired: z.boolean(),
  /** 一度に変更できる上限件数（0 は上限なし） */
  maxRecords: z.number().int().min(0),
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

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  buttonLabel: '',
  targetViewsEnabled: false,
  targetViews: [],
  allowedActionsEnabled: false,
  allowedActions: [],
  countConfirmationRequired: true,
  maxRecords: 0,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 * 項目が欠けている条件は既定値で補う。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  const rawConditions: unknown = (config as { conditions?: unknown } | null)?.conditions;
  if (!Array.isArray(rawConditions) || rawConditions.length === 0) {
    return createConfig();
  }
  const conditions = rawConditions.map((raw) => {
    const merged = { ...getNewCondition(), ...(typeof raw === 'object' && raw ? raw : {}) };
    const result = LatestPluginConditionSchema.safeParse(merged);
    return result.success ? result.data : getNewCondition();
  });
  return { version: 1, conditions };
};
