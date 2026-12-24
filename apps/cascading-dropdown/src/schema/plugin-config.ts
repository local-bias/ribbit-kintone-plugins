import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

/** 大分類の1つの選択肢と、そのとき選べる小分類の選択肢 */
export const OptionMappingSchema = z.object({
  parentValue: z.string(),
  childValues: z.array(z.string()),
});
export type OptionMapping = z.infer<typeof OptionMappingSchema>;

/** 大分類が空のときの小分類 */
export const WhenParentEmptySchema = z.enum(['none', 'all']);
export type WhenParentEmpty = z.infer<typeof WhenParentEmptySchema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),
  /** 大分類（ドロップダウン・ラジオボタン） */
  parentFieldCode: z.string(),
  /** 小分類（ドロップダウン） */
  childFieldCode: z.string(),
  /** 大分類の選択肢ごとの、選べる小分類の選択肢 */
  mappings: z.array(OptionMappingSchema),
  /** 大分類が空のとき、小分類を選べなくするか、すべて選べるようにするか */
  whenParentEmpty: WhenParentEmptySchema,
  /**
   * 絞り込んだ選択肢を出すスペースフィールド（空なら元のドロップダウンのまま、
   * 選べない値を選んだときにエラーを出す）
   */
  spaceId: z.string(),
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
  parentFieldCode: '',
  childFieldCode: '',
  mappings: [],
  whenParentEmpty: 'none',
  spaceId: '',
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
        ...(typeof condition === 'object' && condition !== null && !Array.isArray(condition)
          ? condition
          : {}),
      });
      return merged.success ? [merged.data] : [];
    });
    if (conditions.length > 0) {
      return { version: 1, conditions };
    }
  }
  return createConfig();
};
