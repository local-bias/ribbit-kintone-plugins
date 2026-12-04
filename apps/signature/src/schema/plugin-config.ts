import { nanoid } from 'nanoid';
import { z } from 'zod';
import {
  BackgroundModeSchema,
  ImageFormatSchema,
  SaveModeSchema,
  TargetEventSchema,
} from './image';

export const DEFAULT_PEN_COLOR = '#111827';
export const DEFAULT_PEN_WIDTH = 3;
export const DEFAULT_CANVAS_HEIGHT = 220;
export const DEFAULT_IMAGE_QUALITY = 0.9;
export const DEFAULT_FILE_NAME_PREFIX = 'signature';

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ（例: 顧客署名、担当者署名） */
  memo: z.string(),
  /** 署名パッドを設置するスペースフィールドの要素ID */
  targetSpaceId: z.string(),
  /** 署名画像を保存する添付ファイルフィールドのフィールドコード */
  targetFileFieldCode: z.string(),
  /** プラグインを有効にする画面 */
  targetEvents: z.array(TargetEventSchema),
  /** モバイル画面でも有効にするか */
  enableOnMobile: z.boolean(),
  /** 出力画像フォーマット */
  imageFormat: ImageFormatSchema,
  /** 出力画質（0.1〜1.0、PNG 以外のフォーマットで適用） */
  imageQuality: z.number().min(0.1).max(1),
  /** 出力画像の背景モード */
  backgroundMode: BackgroundModeSchema,
  /** 既存添付ファイルがある場合の保存方式（append: 追記 / replace: 置き換え） */
  saveMode: SaveModeSchema,
  /** 保存する画像ファイル名の接頭辞 */
  fileNamePrefix: z.string(),
  /** 初期ペン色（HEX カラーコード） */
  defaultPenColor: z.string(),
  /** 初期ペン太さ（px） */
  defaultPenWidth: z.number().min(1).max(16),
  /** 署名キャンバスの高さ（px） */
  canvasHeight: z.number().min(120).max(600),
  /** 未描画時の案内テキスト（空文字の場合はデフォルト表示） */
  placeholderText: z.string(),
  /** 標準の添付ファイルフィールドを非表示にするか（作成・編集画面） */
  hideVanillaFileField: z.boolean(),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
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
  memo: '',
  targetSpaceId: '',
  targetFileFieldCode: '',
  targetEvents: ['create', 'edit', 'detail'],
  enableOnMobile: true,
  imageFormat: 'png',
  imageQuality: DEFAULT_IMAGE_QUALITY,
  backgroundMode: 'white',
  saveMode: 'append',
  fileNamePrefix: DEFAULT_FILE_NAME_PREFIX,
  defaultPenColor: DEFAULT_PEN_COLOR,
  defaultPenWidth: DEFAULT_PEN_WIDTH,
  canvasHeight: DEFAULT_CANVAS_HEIGHT,
  placeholderText: '',
  hideVanillaFileField: false,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  return createConfig();
};
