import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

export const ResetUnitSchema = z.enum(['none', 'year', 'fiscalYear', 'month', 'day']);

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),
  /** 番号を入れるフィールド（文字列1行） */
  fieldCode: z.string(),
  /** 番号の書式。{yyyy} {yy} {MM} {dd} {fy} {fyy} {seq} が使える */
  template: z.string(),
  /** 連番の最小桁数（足りない分は0で埋める） */
  digits: z.number().int().min(1).max(10),
  /** 連番を1から振り直す単位 */
  reset: ResetUnitSchema,
  /** 年度の開始月（1〜12） */
  fiscalStartMonth: z.number().int().min(1).max(12),
  /** 期間を決める基準日のフィールド（空なら保存した日） */
  baseDateFieldCode: z.string(),
  /** 作成・編集画面で番号のフィールドを編集できないようにする */
  lockField: z.boolean(),
  /** 一覧画面に、番号のないレコードへまとめて採番するボタンを出す */
  showBulkButton: z.boolean(),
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

export const DEFAULT_TEMPLATE = 'No.{yyyy}-{seq}';

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  fieldCode: '',
  template: DEFAULT_TEMPLATE,
  digits: 4,
  reset: 'year',
  fiscalStartMonth: 4,
  baseDateFieldCode: '',
  lockField: true,
  showBulkButton: true,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 * 欠けている項目は既定値で埋める。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  const raw = config as { conditions?: unknown };
  if (Array.isArray(raw?.conditions)) {
    const conditions = raw.conditions.flatMap((condition) => {
      const merged = LatestPluginConditionSchema.safeParse({
        ...getNewCondition(),
        ...(typeof condition === 'object' && condition !== null ? condition : {}),
      });
      return merged.success ? [merged.data] : [];
    });
    if (conditions.length > 0) {
      return { version: 1, conditions };
    }
  }
  return createConfig();
};
