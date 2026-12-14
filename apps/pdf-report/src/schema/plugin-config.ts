import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── 共通型・サブスキーマ ────────────────────────

export const AiProviderTypeSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'azure-openai',
  'openrouter',
  'custom',
  'kintone-ai',
]);
export type AiProviderType = z.infer<typeof AiProviderTypeSchema>;

export const FontPresetSchema = z.enum(['noto-sans-jp', 'noto-serif-jp']);
export type FontPreset = z.infer<typeof FontPresetSchema>;

export const TemplateAppConfigSchema = z.object({
  /** テンプレート管理アプリID */
  appId: z.string().default(''),
  /** テンプレート名フィールド（文字列1行） */
  nameFieldCode: z.string().default(''),
  /** ベースPDFフィールド（添付ファイル・任意：空なら白紙ベース） */
  basePdfFieldCode: z.string().default(''),
  /** 続紙PDFフィールド（添付ファイル・任意：2ページ目以降の下敷き） */
  continuationPdfFieldCode: z.string().default(''),
  /** テンプレート定義JSONフィールド（複数行テキストまたは添付ファイル） */
  schemaFieldCode: z.string().default(''),
  /** カスタムフォントフィールド（添付ファイル・任意：TTF/OTF） */
  fontFieldCode: z.string().default(''),
});
export type TemplateAppConfig = z.infer<typeof TemplateAppConfigSchema>;

export const FontConfigSchema = z.object({
  /** 既定の日本語フォントプリセット（外部CDNオンデマンド取得＋IndexedDBキャッシュ） */
  defaultPreset: FontPresetSchema.default('noto-sans-jp'),
  /** 既定フォントURLの上書き（任意・自社CDNやR2利用時） */
  customFontUrl: z.string().default(''),
});
export type FontConfig = z.infer<typeof FontConfigSchema>;

export const AiCommonConfigSchema = z.object({
  providerType: AiProviderTypeSchema.default('openai'),
  model: z.string().default(''),
  baseUrl: z.string().default(''),
  azureResourceName: z.string().default(''),
  azureDeploymentName: z.string().default(''),
  azureApiVersion: z.string().default(''),
  /** kintone.plugin.app.setProxyConfig に登録済みの送信先URL */
  registeredProxyEndpoint: z.string().default(''),
  /** AI解析時にPDFページのラスタライズ画像も送信するか（マルチモーダル対応モデル向け） */
  sendPageImages: z.boolean().default(true),
});
export type AiCommonConfig = z.infer<typeof AiCommonConfigSchema>;

export const DetailOutputConfigSchema = z.object({
  enabled: z.boolean().default(true),
  /** プレビュー確認後にダウンロードするか、即ダウンロードするか */
  action: z.enum(['preview', 'download']).default('preview'),
  /** ボタン配置先 */
  placement: z.enum(['header', 'space']).default('header'),
  /** スペース配置時の要素ID */
  spaceFieldId: z.string().default(''),
});
export type DetailOutputConfig = z.infer<typeof DetailOutputConfigSchema>;

export const IndexOutputConfigSchema = z.object({
  enabled: z.boolean().default(true),
  /** 一括出力の既定モード（ZIP / 結合PDF） */
  defaultMode: z.enum(['zip', 'merged']).default('zip'),
  /** 1ファイル（ZIP / 結合PDF）あたりの最大レコード件数（超過時は複数ファイルへ自動分割） */
  maxRecords: z.number().int().min(1).max(1000).default(200),
});
export type IndexOutputConfig = z.infer<typeof IndexOutputConfigSchema>;

// ─── V1 ────────────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 帳票表示名（ボタンやメニューに表示） */
  name: z.string(),
  /** 有効フラグ */
  enabled: z.boolean().default(true),
  /** テンプレート管理アプリのレコードID */
  templateRecordId: z.string().default(''),
  /** 詳細画面での出力設定 */
  detailOutput: DetailOutputConfigSchema,
  /** 一覧画面での一括出力設定 */
  indexOutput: IndexOutputConfigSchema,
  /** 単一PDFのファイル名テンプレート（例: {{$templateName}}_{{$id}}.pdf） */
  fileNameTemplate: z.string().default('{{$templateName}}_{{$id}}.pdf'),
  /** 一括ZIPのファイル名テンプレート */
  zipFileNameTemplate: z.string().default('{{$templateName}}_{{$today}}.zip'),
  /** 条件メモ */
  memo: z.string().default(''),
});
export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginCommonConfigV1Schema = z.object({
  templateApp: TemplateAppConfigSchema,
  fonts: FontConfigSchema,
  ai: AiCommonConfigSchema,
  memo: z.string().default(''),
});
export type PluginCommonConfigV1 = z.infer<typeof PluginCommonConfigV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: PluginCommonConfigV1Schema,
  conditions: z.array(PluginConditionV1Schema),
});
export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ────────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginCommonConfig = PluginCommonConfigV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const getDefaultTemplateAppConfig = (): TemplateAppConfig => ({
  appId: '',
  nameFieldCode: '',
  basePdfFieldCode: '',
  continuationPdfFieldCode: '',
  schemaFieldCode: '',
  fontFieldCode: '',
});

export const getDefaultFontConfig = (): FontConfig => ({
  defaultPreset: 'noto-sans-jp',
  customFontUrl: '',
});

export const getDefaultAiCommonConfig = (): AiCommonConfig => ({
  providerType: 'openai',
  model: '',
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  registeredProxyEndpoint: '',
  sendPageImages: true,
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  name: '',
  enabled: true,
  templateRecordId: '',
  detailOutput: {
    enabled: true,
    action: 'preview',
    placement: 'header',
    spaceFieldId: '',
  },
  indexOutput: {
    enabled: true,
    defaultMode: 'zip',
    maxRecords: 200,
  },
  fileNameTemplate: '{{$templateName}}_{{$id}}.pdf',
  zipFileNameTemplate: '{{$templateName}}_{{$today}}.zip',
  memo: '',
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  common: {
    templateApp: getDefaultTemplateAppConfig(),
    fonts: getDefaultFontConfig(),
    ai: getDefaultAiCommonConfig(),
    memo: '',
  },
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンや部分欠損の設定を最新スキーマへ安全にマイグレーションする。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  return createConfig();
};
