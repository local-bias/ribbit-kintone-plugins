import { z } from 'zod';

/*
 * プラグインの設定情報
 *
 * z.mergeを使ってバージョン間の差分を表現することもできるが、型推論が複雑になるため、重複を許容して定義する
 */

export const HeadingTargetTypeSchema = z.union([
  z.literal('space'),
  z.literal('group'),
  z.literal('label'),
]);

export type HeadingTargetType = z.infer<typeof HeadingTargetTypeSchema>;

export const GenerationModeSchema = z.union([z.literal('manual'), z.literal('auto')]);

export type GenerationMode = z.infer<typeof GenerationModeSchema>;

const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  tocTitle: z.string().optional(),
  maxWidth: z.number().optional(),
  headings: z.array(
    z.object({
      spaceId: z.string(),
      label: z.string(),
      color: z.string().optional(),
    })
  ),
});

const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  common: z.object({
    type: z.union([z.literal('sticky-left'), z.literal('sidebar-right')]),
    tocTitle: z.string(),
    maxWidth: z.number().nullable(),
  }),
  conditions: z.array(
    z.object({
      spaceId: z.string(),
      label: z.string(),
      color: z.string(),
    })
  ),
});

const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  common: z.object({
    type: z.union([z.literal('sticky-left'), z.literal('sidebar-right')]),
    tocTitle: z.string(),
    maxWidth: z.number().nullable(),
    /** 目次の生成方式: 'auto'（フォームから自動生成） | 'manual'（手動設定） */
    mode: GenerationModeSchema,
    /** 自動生成モードで対象とする要素種別 */
    autoTargets: z.object({
      groups: z.boolean(),
      labels: z.boolean(),
      spaces: z.boolean(),
    }),
    /** 自動生成モードでのアクセントカラー */
    autoDefaultColor: z.string(),
    /** グループ（またはグループ内の要素）をクリックしたときに閉じていれば自動で開く */
    autoOpenGroup: z.boolean(),
    /** 非表示の要素を目次からも自動で隠す */
    hideHiddenTargets: z.boolean(),
  }),
  conditions: z.array(
    z.object({
      /** 設定行を一意に識別するID */
      id: z.string(),
      /** 見出し対象の種類 */
      targetType: HeadingTargetTypeSchema,
      /**
       * 対象を特定するキー:
       * - space: スペースの要素ID
       * - group: グループのフィールドコード
       * - label: ラベルの要素ID（未設定の場合はHTML除去後の文言）
       */
      targetKey: z.string(),
      /** 目次に表示する見出し名（空の場合はグループ名・ラベル文言・スペースIDを自動利用） */
      label: z.string(),
      /** 見出しのアクセントカラー */
      color: z.string(),
      /** スペースの場合に見出し(h2)をスペース内へ描画するかどうか */
      renderHeading: z.boolean(),
    })
  ),
});

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
]);

const LatestPluginConfigSchema = PluginConfigV3Schema;

export const LatestPluginConditionSchema = LatestPluginConfigSchema.shape.conditions.element;

/** 🔌 過去全てのバージョンを含むプラグインの設定情報 */
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;

/** 🔌 プラグインがアプリ単位で保存する設定情報 */
export type PluginConfig = z.infer<typeof LatestPluginConfigSchema>;

/** 🔌 プラグインの詳細設定 */
export type PluginCondition = PluginConfig['conditions'][number];
