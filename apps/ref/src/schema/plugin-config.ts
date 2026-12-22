import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 (旧単体リポジトリ形式: version 未指定 & refference* 綴り) ───

const LegacyConditionV1Schema = z.object({
  spaceId: z.string().default(''),
  keyField: z.string().default(''),
  refferenceAppId: z.union([z.string(), z.number().transform(String)]).default(''),
  refferenceKeyField: z.string().default(''),
  refferenceField: z.string().default(''),
  width: z.coerce.number().optional().default(0),
});

const PluginConfigV1Schema = z.object({
  version: z.literal(1).optional(),
  conditions: z.array(LegacyConditionV1Schema),
});
export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── V2 ────────────────────────────────

export const PluginConditionV2Schema = z.object({
  id: z.string(),
  spaceId: z.string(),
  keyField: z.string(),
  referenceAppId: z.string(),
  referenceKeyField: z.string(),
  referenceField: z.string(),
  width: z.number(),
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

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  spaceId: '',
  keyField: '',
  referenceAppId: '',
  referenceKeyField: '',
  referenceField: '',
  width: 0,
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
        spaceId: condition.spaceId,
        keyField: condition.keyField,
        referenceAppId: condition.refferenceAppId,
        referenceKeyField: condition.refferenceKeyField,
        referenceField: condition.refferenceField,
        width: condition.width,
      })),
    };
  }

  return createConfig();
};
