import { nanoid } from 'nanoid';
import { z } from 'zod';

export const EmbeddingModeSchema = z.enum(['space', 'header']);
export type EmbeddingMode = z.infer<typeof EmbeddingModeSchema>;

export const CopyTargetFieldSchema = z.object({
  src: z.string(),
  dst: z.string(),
});
export type CopyTargetField = z.infer<typeof CopyTargetFieldSchema>;

// ─── V1 ────────────────────────────────

const PluginConditionV1Schema = z.object({
  fieldSrc: z.string(),
  fieldDst: z.string(),
  spaceId: z.string(),
  buttonLabel: z.string(),
});

const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

// ─── V2 ────────────────────────────────

const PluginConditionV2Schema = z.object({
  buttonLabel: z.string(),
  embeddingMode: EmbeddingModeSchema,
  spaceId: z.string(),
  copyTargetFields: z.array(CopyTargetFieldSchema),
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
  buttonLabel: 'フィールドコピー',
  embeddingMode: 'header',
  spaceId: '',
  copyTargetFields: [{ src: '', dst: '' }],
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
        conditions?: Array<{
          fieldSrc?: unknown;
          fieldDst?: unknown;
          spaceId?: unknown;
          buttonLabel?: unknown;
        }>;
      };
      const rawConditions = Array.isArray(legacy.conditions) ? legacy.conditions : [];
      return migrateConfig({
        version: 2,
        conditions:
          rawConditions.length > 0
            ? rawConditions.map((condition) => ({
                buttonLabel:
                  typeof condition.buttonLabel === 'string'
                    ? condition.buttonLabel
                    : 'フィールドコピー',
                embeddingMode: 'space' as const,
                spaceId: typeof condition.spaceId === 'string' ? condition.spaceId : '',
                copyTargetFields: [
                  {
                    src: typeof condition.fieldSrc === 'string' ? condition.fieldSrc : '',
                    dst: typeof condition.fieldDst === 'string' ? condition.fieldDst : '',
                  },
                ],
              }))
            : [
                {
                  buttonLabel: 'フィールドコピー',
                  embeddingMode: 'header' as const,
                  spaceId: '',
                  copyTargetFields: [{ src: '', dst: '' }],
                },
              ],
      });
    }
    case 2:
      return migrateConfig({
        version: 3,
        conditions: anyConfig.conditions.map((condition) => ({
          id: nanoid(),
          ...condition,
          copyTargetFields:
            condition.copyTargetFields.length > 0
              ? condition.copyTargetFields
              : [{ src: '', dst: '' }],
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
