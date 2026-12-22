import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  rows: z.array(
    z.object({
      src: z.string(),
      dst: z.string(),
      updates: z.boolean(),
    })
  ),
});

// ─── V2 ────────────────────────────────

const PluginConditionV2Schema = z.object({
  srcFieldCode: z.string(),
  dstFieldCode: z.string(),
  isUpdateOnSave: z.boolean(),
});

const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});

// ─── V3 ────────────────────────────────

export const PluginConditionV3Schema = PluginConditionV2Schema.extend({
  id: z.string(),
});

export const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  conditions: z.array(PluginConditionV3Schema),
});

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV3Schema;
export const LatestPluginConfigSchema = PluginConfigV3Schema;

export type PluginCondition = z.infer<typeof PluginConditionV3Schema>;
export type PluginConfig = z.infer<typeof PluginConfigV3Schema>;

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
]);
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  srcFieldCode: '',
  dstFieldCode: '',
  isUpdateOnSave: false,
});

export const createConfig = (): PluginConfig => ({
  version: 3,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマ（V3）へマイグレーションする。
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  if (!anyConfig || typeof anyConfig !== 'object') {
    return createConfig();
  }

  const { version } = anyConfig;
  switch (version) {
    case undefined:
    case 1: {
      const legacy = anyConfig as {
        rows?: Array<{ src?: unknown; dst?: unknown; updates?: unknown }>;
      };
      const rows = Array.isArray(legacy.rows) ? legacy.rows : [];
      return migrateConfig({
        version: 2,
        conditions:
          rows.length > 0
            ? rows.map((row) => ({
                srcFieldCode: typeof row.src === 'string' ? row.src : '',
                dstFieldCode: typeof row.dst === 'string' ? row.dst : '',
                isUpdateOnSave: Boolean(row.updates),
              }))
            : [{ srcFieldCode: '', dstFieldCode: '', isUpdateOnSave: false }],
      });
    }
    case 2:
      return migrateConfig({
        version: 3,
        conditions: anyConfig.conditions.map((condition) => ({
          id: nanoid(),
          ...condition,
        })),
      });
    case 3:
    default: {
      const parsed = LatestPluginConfigSchema.safeParse(anyConfig);
      if (parsed.success) {
        return parsed.data;
      }
      return createConfig();
    }
  }
};
