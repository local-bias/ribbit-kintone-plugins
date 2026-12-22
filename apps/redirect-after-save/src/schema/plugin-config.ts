import { nanoid } from 'nanoid';
import { z } from 'zod';

export const ConditionTriggerSchema = z.enum(['create', 'edit']);
export type ConditionTrigger = z.infer<typeof ConditionTriggerSchema>;

export const TransitionTypeSchema = z.enum([
  'create',
  'portal',
  'app',
  'space',
  'custom',
  'default',
]);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

export const TransitionSchema = z.object({
  label: z.string(),
  type: TransitionTypeSchema,
  value: z.string(),
});
export type Transition = z.infer<typeof TransitionSchema>;

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  trigger: z.array(ConditionTriggerSchema),
  transitions: z.array(TransitionSchema),
  isDialogHidden: z.boolean(),
  dialogTitle: z.string(),
  dialogDescription: z.string(),
});

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});
export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── V2 ────────────────────────────────

export const PluginConditionV2Schema = PluginConditionV1Schema.extend({
  id: z.string(),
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

export const getNewCondition = (defaults?: {
  transitionLabel?: string;
  dialogTitle?: string;
  dialogDescription?: string;
}): PluginCondition => ({
  id: nanoid(),
  trigger: ['create', 'edit'],
  transitions: [
    {
      type: 'custom',
      value: '/k/',
      label: defaults?.transitionLabel ?? 'ポータル画面へ',
    },
  ],
  isDialogHidden: false,
  dialogTitle: defaults?.dialogTitle ?? 'レコードの保存が完了しました',
  dialogDescription:
    defaults?.dialogDescription ?? 'レコードの保存が完了しました。移動先を選択してください。',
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
        return parsed.success ? parsed.data : getNewCondition();
      });

      return migrateConfig({
        version: 1,
        conditions,
      });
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
