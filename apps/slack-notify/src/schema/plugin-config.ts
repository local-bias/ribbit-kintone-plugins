import { getNewNotifyRuleBase, NotifyRuleBaseSchema } from '@repo/record-notify';
import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = NotifyRuleBaseSchema.extend({
  /** 通知先のチャンネル ID（C から始まる英数字） */
  channelId: z.string(),
  /** メンションするユーザー ID（U から始まる英数字） */
  mentionUserIds: z.array(z.string()),
  /** チャンネルの全員にメンションする（@channel） */
  mentionChannel: z.boolean(),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginCommonConfigV1Schema = z.object({
  memo: z.string(),
});

export type PluginCommonConfigV1 = z.infer<typeof PluginCommonConfigV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: PluginCommonConfigV1Schema,
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginCommonConfig = PluginCommonConfigV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const getNewCondition = (): PluginCondition => ({
  ...getNewNotifyRuleBase(nanoid()),
  channelId: '',
  mentionUserIds: [],
  mentionChannel: false,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  common: { memo: '' },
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
  const raw = config as { common?: unknown; conditions?: unknown } | null;
  const common = PluginCommonConfigV1Schema.safeParse(raw?.common);
  const rawConditions = Array.isArray(raw?.conditions) ? raw.conditions : [];
  const conditions = rawConditions.map((item) => {
    const base = getNewCondition();
    const merged = { ...base, ...(typeof item === 'object' && item ? item : {}) };
    const result = LatestPluginConditionSchema.safeParse(merged);
    return result.success ? result.data : base;
  });
  return {
    version: 1,
    common: common.success ? common.data : { memo: '' },
    conditions: conditions.length > 0 ? conditions : [getNewCondition()],
  };
};
