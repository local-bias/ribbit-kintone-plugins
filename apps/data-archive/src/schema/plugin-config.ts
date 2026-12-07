import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

export const AllowedEntityTypeSchema = z.enum(['USER', 'GROUP', 'ORGANIZATION']);
export type AllowedEntityType = z.infer<typeof AllowedEntityTypeSchema>;

export const AllowedEntityRuleSchema = z.object({
  id: z.string(),
  type: AllowedEntityTypeSchema,
  code: z.string(),
});
export type AllowedEntityRuleConfig = z.infer<typeof AllowedEntityRuleSchema>;

export const ApiCourseSchema = z.enum(['standard', 'wide']);
export type ApiCourse = z.infer<typeof ApiCourseSchema>;

export const ViewScopeSchema = z.enum(['all', 'selected']);
export type ViewScope = z.infer<typeof ViewScopeSchema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 一覧ヘッダーに表示する起動ボタンラベル（空の場合は既定ラベルを使用） */
  buttonLabel: z.string(),
  /** ボタン表示対象の一覧モード */
  viewScope: ViewScopeSchema,
  /** viewScope === 'selected' の場合に表示を許可する一覧ID */
  targetViewIds: z.array(z.string()),
  /** ボタンを表示するユーザー・グループ・組織（空の場合は全員に表示） */
  allowedEntities: z.array(AllowedEntityRuleSchema),
  /** 日次 API リクエスト上限警告の基準コース */
  apiCourse: ApiCourseSchema,
  /** 関連アプリ探索の最大深度（既定値） */
  defaultMaxDepth: z.number().int().min(0).max(10),
  /** 関連アプリ探索の最大アプリ数（既定値） */
  defaultMaxApps: z.number().int().min(1).max(50),
  /** 添付ファイルを含めるかの初期値 */
  defaultIncludeAttachments: z.boolean(),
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
export type AnyPluginConfig = PluginConfigV1;

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  buttonLabel: '',
  viewScope: 'all',
  targetViewIds: [],
  allowedEntities: [],
  apiCourse: 'standard',
  defaultMaxDepth: 3,
  defaultMaxApps: 20,
  defaultIncludeAttachments: true,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

export const getDailyApiLimitForCourse = (course: ApiCourse): number =>
  course === 'wide' ? 100_000 : 10_000;

export const shouldShowButtonForView = (
  condition: PluginCondition,
  viewId: string | number
): boolean => {
  if (condition.viewScope === 'all') {
    return true;
  }
  return condition.targetViewIds.includes(String(viewId));
};

/**
 * 過去バージョンの設定や未設定値を最新スキーマへ安全にマイグレーションする。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  return createConfig();
};
