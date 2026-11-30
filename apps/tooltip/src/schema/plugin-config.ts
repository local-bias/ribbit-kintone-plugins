import { z } from 'zod';

const TargetEventSchema = z.union([
  z.literal('create'),
  z.literal('edit'),
  z.literal('index'),
  z.literal('detail'),
]);

const IconTypeV2ToV5Schema = z.union([
  z.literal('info'),
  z.literal('warning'),
  z.literal('error'),
  z.literal('success'),
]);

const IconTypeV6Schema = z.union([
  z.literal('info'),
  z.literal('help'),
  z.literal('warning'),
  z.literal('error'),
  z.literal('success'),
]);

const IconSizeSchema = z.union([z.literal('sm'), z.literal('md'), z.literal('lg')]);

const TooltipTriggerSchema = z.union([z.literal('hover'), z.literal('click'), z.literal('focus')]);

const TooltipPlacementSchema = z.union([
  z.literal('auto'),
  z.literal('top'),
  z.literal('bottom'),
  z.literal('left'),
  z.literal('right'),
]);

const ConditionTypeSchema = z.union([z.literal('icon'), z.literal('emoji')]);
const ContentModeSchema = z.union([z.literal('richText'), z.literal('html')]);
const HexColorSchema = z
  .string()
  .trim()
  .regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);

const PluginConditionV1Schema = z.object({
  field: z.string(),
  label: z.string(),
});
const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});
type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

const PluginConditionV2Schema = z.object({
  // - 継続 ---------------
  fieldCode: z.string(),
  label: z.string(),
  // - 追加 ---------------
  type: ConditionTypeSchema,
  emoji: z.string(),
  iconType: IconTypeV2ToV5Schema,
  iconColor: z.string(),
});
const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});
type PluginConfigV2 = z.infer<typeof PluginConfigV2Schema>;

const PluginConditionV3Schema = z.object({
  // - 継続 ---------------
  fieldCode: z.string(),
  label: z.string(),
  type: ConditionTypeSchema,
  emoji: z.string(),
  iconType: IconTypeV2ToV5Schema,
  iconColor: z.string(),
  // - 追加 ---------------
  id: z.string(),
});
const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  conditions: z.array(PluginConditionV3Schema),
});
type PluginConfigV3 = z.infer<typeof PluginConfigV3Schema>;

const PluginConditionV4Schema = z.object({
  // - 継続 ---------------
  fieldCode: z.string(),
  label: z.string(),
  type: ConditionTypeSchema,
  emoji: z.string(),
  iconType: IconTypeV2ToV5Schema,
  iconColor: z.string(),
  /**
   * 設定情報のID
   */
  id: z.string(),
  // - 追加 ---------------
  /**
   * ツールチップを表示する画面
   * - create: レコード追加画面
   * - edit: レコード編集画面
   * - detail: レコード詳細画面
   * - index: 一覧画面
   */
  targetEvents: z.array(TargetEventSchema),
  /**
   * ツールチップのデザイン: 背景色
   *
   * ツールチップの`backgroundColor`プロパティに使用されます
   */
  backgroundColor: z.string(),
  /**
   * ツールチップのデザイン: テキストの色
   *
   * ツールチップの`color`プロパティに使用されます
   */
  foregroundColor: z.string(),
});
const PluginConfigV4Schema = z.object({
  version: z.literal(4),
  conditions: z.array(PluginConditionV4Schema),
});
type PluginConfigV4 = z.infer<typeof PluginConfigV4Schema>;

const PluginConditionV5Schema = PluginConditionV4Schema.extend({
  // - 追加 ---------------
  /**
   * ツールチップに表示する内容の入力モード
   * - richText: リッチエディタで入力した内容
   * - html: HTMLとして直接入力した内容
   */
  contentMode: ContentModeSchema,
  /**
   * HTML入力モードで表示する内容
   */
  html: z.string(),
});
const PluginConfigV5Schema = z.object({
  version: z.literal(5),
  conditions: z.array(PluginConditionV5Schema),
});
type PluginConfigV5 = z.infer<typeof PluginConfigV5Schema>;

const TooltipDesignV6Schema = z.object({
  type: ConditionTypeSchema,
  emoji: z.string(),
  iconType: IconTypeV6Schema,
  iconColor: HexColorSchema,
  /** アイコン表示サイズ */
  iconSize: IconSizeSchema,
  /** ツールチップ背景色 */
  backgroundColor: HexColorSchema,
  /** ツールチップ文字色 */
  foregroundColor: HexColorSchema,
  /** 表示トリガー（PC版） */
  trigger: TooltipTriggerSchema,
  /** 表示位置 */
  placement: TooltipPlacementSchema,
  /** ツールチップ最大幅(px) */
  maxWidth: z.number().int().min(160).max(800),
});

const PluginCommonConfigV6Schema = TooltipDesignV6Schema.extend({
  /** 新規条件作成時のデフォルト対象画面 */
  targetEvents: z.array(TargetEventSchema),
});

const PluginConditionV6Schema = TooltipDesignV6Schema.extend({
  id: z.string(),
  fieldCode: z.string(),
  label: z.string(),
  contentMode: ContentModeSchema,
  html: z.string(),
  targetEvents: z.array(TargetEventSchema),
  /** この条件の有効/無効 */
  enabled: z.boolean(),
  /** 共通デフォルトデザインを使用するか */
  useCommonDesign: z.boolean(),
});

const PluginConfigV6Schema = z.object({
  version: z.literal(6),
  common: PluginCommonConfigV6Schema,
  conditions: z.array(PluginConditionV6Schema),
});
type PluginConfigV6 = z.infer<typeof PluginConfigV6Schema>;

export type PluginConfig = PluginConfigV6;
export type PluginCommonConfig = PluginConfig['common'];
export type PluginCondition = PluginConfig['conditions'][number];
export type TooltipDesign = z.infer<typeof TooltipDesignV6Schema>;

export const LatestPluginConditionSchema = PluginConditionV6Schema;
export const LatestPluginConfigSchema = PluginConfigV6Schema;

/**
 * 🔌 過去全てのバージョンを含むプラグインの設定情報
 *
 * 設定情報は各ユーザーのkintoneに格納されるため、必ずしも最新バージョンの設定情報が格納されているとは限りません。
 * そのため、設定情報を復元する際には、全てのバージョンに対応した型を使用する必要があります。
 */
export type AnyPluginConfig =
  | PluginConfigV1
  | PluginConfigV2
  | PluginConfigV3
  | PluginConfigV4
  | PluginConfigV5
  | PluginConfigV6;

export type TargetEvent = z.infer<typeof TargetEventSchema>;
export type IconType = z.infer<typeof IconTypeV6Schema>;
export type IconSize = z.infer<typeof IconSizeSchema>;
export type TooltipTrigger = z.infer<typeof TooltipTriggerSchema>;
export type TooltipPlacement = z.infer<typeof TooltipPlacementSchema>;
export type ConditionType = z.infer<typeof ConditionTypeSchema>;
export type TooltipContentMode = z.infer<typeof ContentModeSchema>;
