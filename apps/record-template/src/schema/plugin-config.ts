import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── 共通リテラル型 ─────────────────────────

export const TargetScopeSchema = z.enum(['all', 'specific']);
export type TargetScope = z.infer<typeof TargetScopeSchema>;

export const OverwriteModeSchema = z.enum(['overwrite', 'emptyOnly']);
export type OverwriteMode = z.infer<typeof OverwriteModeSchema>;

export const SpaceActionModeSchema = z.enum(['picker', 'direct', 'save']);
export type SpaceActionMode = z.infer<typeof SpaceActionModeSchema>;

export const ButtonVariantSchema = z.enum(['primary', 'primary-outline', 'outline', 'ghost']);
export type ButtonVariant = z.infer<typeof ButtonVariantSchema>;

// ─── V1 ────────────────────────────────

export const TemplateAppConfigV1Schema = z.object({
  /** テンプレート管理アプリのアプリID */
  appId: z.string(),
  /** テンプレート名フィールドコード（必須：文字列1行） */
  nameFieldCode: z.string(),
  /** テンプレートデータJSONフィールドコード（必須：文字列複数行） */
  dataFieldCode: z.string(),
  /** カテゴリフィールドコード（任意） */
  categoryFieldCode: z.string(),
  /** 説明フィールドコード（任意） */
  descriptionFieldCode: z.string(),
  /** 対象アプリIDフィールドコード（任意：複数アプリで管理アプリを共用する場合に使用） */
  targetAppIdFieldCode: z.string(),
  /** 対象範囲（全フィールド/特定フィールド）の記録用フィールドコード（任意） */
  scopeFieldCode: z.string(),
});

export type TemplateAppConfig = z.infer<typeof TemplateAppConfigV1Schema>;

export const IndexCreateConfigV1Schema = z.object({
  /** 一覧画面ヘッダーに「テンプレートから作成」ボタンを表示するか */
  enabled: z.boolean(),
  /** ボタン表示ラベル */
  buttonLabel: z.string(),
  /** 適用対象フィールドの制御方式 */
  targetScope: TargetScopeSchema,
  /** targetScope === 'specific' 時の対象フィールドコード一覧 */
  targetFieldCodes: z.array(z.string()),
  /** targetScope === 'all' 時の除外フィールドコード一覧 */
  excludeFieldCodes: z.array(z.string()),
  /** 既存値がある場合の挙動 */
  overwriteMode: OverwriteModeSchema,
  /** 表示テンプレートを絞り込むカテゴリ（空欄なら全件） */
  categoryFilter: z.string(),
});

export type IndexCreateConfig = z.infer<typeof IndexCreateConfigV1Schema>;

export const RecordHeaderConfigV1Schema = z.object({
  /** 新規作成画面ヘッダーにテンプレート適用ボタンを表示するか */
  enableApplyOnCreate: z.boolean(),
  /** 編集画面ヘッダーにテンプレート適用ボタンを表示するか */
  enableApplyOnEdit: z.boolean(),
  /** 新規作成画面ヘッダーにテンプレート保存ボタンを表示するか */
  enableSaveOnCreate: z.boolean(),
  /** 編集画面ヘッダーにテンプレート保存ボタンを表示するか */
  enableSaveOnEdit: z.boolean(),
  /** 詳細画面ヘッダーにテンプレート保存ボタンを表示するか */
  enableSaveOnDetail: z.boolean(),
  /** 適用ボタンの表示ラベル */
  applyButtonLabel: z.string(),
  /** 保存ボタンの表示ラベル */
  saveButtonLabel: z.string(),
  /** ヘッダーからの適用・保存時の既定対象スコープ */
  defaultTargetScope: TargetScopeSchema,
  /** defaultTargetScope === 'specific' 時の対象フィールドコード一覧 */
  defaultTargetFieldCodes: z.array(z.string()),
  /** defaultTargetScope === 'all' 時の除外フィールドコード一覧 */
  defaultExcludeFieldCodes: z.array(z.string()),
  /** ヘッダー適用時の既定上書きモード */
  defaultOverwriteMode: OverwriteModeSchema,
  /** 新規作成画面を開いたときに自動適用するテンプレートレコードID（空欄なら無効） */
  autoApplyTemplateRecordId: z.string(),
});

export type RecordHeaderConfig = z.infer<typeof RecordHeaderConfigV1Schema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件名（管理用） */
  name: z.string(),
  /** 有効・無効 */
  enabled: z.boolean(),
  /** 配置先のスペースフィールド要素ID */
  spaceFieldId: z.string(),
  /** ボタン表示ラベル */
  buttonLabel: z.string(),
  /** ボタンスタイル */
  buttonVariant: ButtonVariantSchema,
  /** ボタン押下時の動作モード */
  actionMode: SpaceActionModeSchema,
  /** actionMode === 'direct' 時に即適用するテンプレートのレコードID */
  templateRecordId: z.string(),
  /** actionMode === 'picker' 時に絞り込むカテゴリ（任意） */
  categoryFilter: z.string(),
  /** 対象フィールドの制御方式 */
  targetScope: TargetScopeSchema,
  /** targetScope === 'specific' 時の対象フィールドコード一覧 */
  targetFieldCodes: z.array(z.string()),
  /** targetScope === 'all' 時の除外フィールドコード一覧 */
  excludeFieldCodes: z.array(z.string()),
  /** 既存値がある場合の挙動 */
  overwriteMode: OverwriteModeSchema,
  /** レコード作成画面で表示するか */
  showOnCreate: z.boolean(),
  /** レコード編集画面で表示するか */
  showOnEdit: z.boolean(),
  /** 条件メモ */
  memo: z.string(),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginCommonConfigV1Schema = z.object({
  templateApp: TemplateAppConfigV1Schema,
  indexCreate: IndexCreateConfigV1Schema,
  recordHeader: RecordHeaderConfigV1Schema,
  memo: z.string(),
});

export type PluginCommonConfigV1 = z.infer<typeof PluginCommonConfigV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: PluginCommonConfigV1Schema,
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginCommonConfig = PluginCommonConfigV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const createEmptyTemplateAppConfig = (): TemplateAppConfig => ({
  appId: '',
  nameFieldCode: '',
  dataFieldCode: '',
  categoryFieldCode: '',
  descriptionFieldCode: '',
  targetAppIdFieldCode: '',
  scopeFieldCode: '',
});

export const createDefaultIndexCreateConfig = (): IndexCreateConfig => ({
  enabled: true,
  buttonLabel: 'テンプレートから作成',
  targetScope: 'all',
  targetFieldCodes: [],
  excludeFieldCodes: [],
  overwriteMode: 'overwrite',
  categoryFilter: '',
});

export const createDefaultRecordHeaderConfig = (): RecordHeaderConfig => ({
  enableApplyOnCreate: true,
  enableApplyOnEdit: true,
  enableSaveOnCreate: true,
  enableSaveOnEdit: true,
  enableSaveOnDetail: true,
  applyButtonLabel: 'テンプレート適用',
  saveButtonLabel: 'テンプレート保存',
  defaultTargetScope: 'all',
  defaultTargetFieldCodes: [],
  defaultExcludeFieldCodes: [],
  defaultOverwriteMode: 'overwrite',
  autoApplyTemplateRecordId: '',
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  name: '',
  enabled: true,
  spaceFieldId: '',
  buttonLabel: 'テンプレート適用',
  buttonVariant: 'outline',
  actionMode: 'picker',
  templateRecordId: '',
  categoryFilter: '',
  targetScope: 'all',
  targetFieldCodes: [],
  excludeFieldCodes: [],
  overwriteMode: 'overwrite',
  showOnCreate: true,
  showOnEdit: true,
  memo: '',
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  common: {
    templateApp: createEmptyTemplateAppConfig(),
    indexCreate: createDefaultIndexCreateConfig(),
    recordHeader: createDefaultRecordHeaderConfig(),
    memo: '',
  },
  conditions: [],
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
