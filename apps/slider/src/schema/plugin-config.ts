import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

const PluginConditionV1Schema = z.object({
  field: z.string(),
  usesStep: z.boolean(),
  step: z.number(),
  min: z.number(),
  max: z.number(),
});

const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

// ─── V2 ────────────────────────────────

export const PluginConditionV2Schema = PluginConditionV1Schema.extend({
  id: z.string(),
});

export const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV2Schema;
export const LatestPluginConfigSchema = PluginConfigV2Schema;

export type PluginCondition = z.infer<typeof PluginConditionV2Schema>;
export type PluginConfig = z.infer<typeof PluginConfigV2Schema>;

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
]);
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  field: '',
  usesStep: false,
  step: 10,
  min: 0,
  max: 100,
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
  switch (version) {
    case undefined: {
      const legacy = anyConfig as { conditions?: unknown };
      if (!Array.isArray(legacy.conditions) || legacy.conditions.length === 0) {
        return createConfig();
      }
      const conditions = legacy.conditions.map((condition) => {
        const parsed = PluginConditionV1Schema.safeParse(condition);
        return parsed.success
          ? parsed.data
          : { field: '', usesStep: false, step: 10, min: 0, max: 100 };
      });
      return migrateConfig({ version: 1, conditions });
    }
    case 1:
      return migrateConfig({
        version: 2,
        conditions: anyConfig.conditions.map((condition) => ({
          id: nanoid(),
          ...condition,
        })),
      });
    case 2:
    default: {
      const parsed = LatestPluginConfigSchema.safeParse(anyConfig);
      if (parsed.success) {
        return parsed.data;
      }
      return createConfig();
    }
  }
};
