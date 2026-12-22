import { nanoid } from 'nanoid';
import { z } from 'zod';

export const SubtableFieldWidthSchema = z.object({
  code: z.string(),
  width: z.number(),
});
export type SubtableFieldWidth = z.infer<typeof SubtableFieldWidthSchema>;

// ─── V1 (旧単体リポジトリ形式: version 未指定 & fields に label を含む) ───

const LegacyFieldV1Schema = z.object({
  code: z.string().default(''),
  label: z.string().optional(),
  width: z.number().default(200),
});

const LegacyConditionV1Schema = z.object({
  targetSubtableCode: z.string().default(''),
  fields: z.array(LegacyFieldV1Schema).default([]),
});

const PluginConfigV1Schema = z.object({
  version: z.literal(1).optional(),
  conditions: z.array(LegacyConditionV1Schema),
});
export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── V2 ────────────────────────────────

export const PluginConditionV2Schema = z.object({
  id: z.string(),
  targetSubtableCode: z.string(),
  fields: z.array(SubtableFieldWidthSchema),
});

export const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});
export type PluginConfigV2 = z.infer<typeof PluginConfigV2Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV2Schema;
export const LatestPluginConfigSchema = PluginConfigV2Schema;

export type PluginCondition = z.infer<typeof PluginConditionV2Schema>;
export type PluginConfig = z.infer<typeof PluginConfigV2Schema>;
export type AnyPluginConfig = PluginConfigV1 | PluginConfigV2;

export const getNewFieldCondition = (): SubtableFieldWidth => ({
  code: '',
  width: 200,
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  targetSubtableCode: '',
  fields: [getNewFieldCondition()],
});

export const createConfig = (): PluginConfig => ({
  version: 2,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマ（V2）へマイグレーションする。
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  if (!anyConfig || typeof anyConfig !== 'object') {
    return createConfig();
  }

  const { version } = anyConfig;
  if (version === 2) {
    const parsed = LatestPluginConfigSchema.safeParse(anyConfig);
    if (parsed.success) {
      return parsed.data;
    }
    return createConfig();
  }

  const legacyParsed = PluginConfigV1Schema.safeParse(anyConfig);
  if (legacyParsed.success && legacyParsed.data.conditions.length > 0) {
    return {
      version: 2,
      conditions: legacyParsed.data.conditions.map((condition) => ({
        id: nanoid(),
        targetSubtableCode: condition.targetSubtableCode,
        fields:
          condition.fields.length > 0
            ? condition.fields.map((field) => ({
                code: field.code,
                width: Number.isFinite(field.width) ? Math.max(0, field.width) : 200,
              }))
            : [getNewFieldCondition()],
      })),
    };
  }

  return createConfig();
};
