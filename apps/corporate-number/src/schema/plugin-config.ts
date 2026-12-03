import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── 共通定数・列挙型 ───────────────────────────────────────────────

export const OVERWRITE_MODES = ['always', 'emptyOnly'] as const;
export const POST_CODE_FORMATS = ['withHyphen', 'withoutHyphen'] as const;
export const ADDRESS_NUMBER_STYLES = ['halfWidth', 'asIs'] as const;
export const FULL_ADDRESS_SEPARATORS = ['none', 'halfSpace', 'fullSpace'] as const;
export const KANA_STYLES = ['fullWidth', 'halfWidth'] as const;

export type OverwriteMode = (typeof OVERWRITE_MODES)[number];
export type PostCodeFormat = (typeof POST_CODE_FORMATS)[number];
export type AddressNumberStyle = (typeof ADDRESS_NUMBER_STYLES)[number];
export type FullAddressSeparator = (typeof FULL_ADDRESS_SEPARATORS)[number];
export type KanaStyle = (typeof KANA_STYLES)[number];

// ─── V1 スキーマ ────────────────────────────────────────────────────

export const FieldMappingsV1Schema = z.object({
  // 基本情報
  name: z.string(),
  kana: z.string(),
  tradeName: z.string(),
  corporateNumber: z.string(),
  invoiceNumber: z.string(),
  corporateKind: z.string(),
  entityType: z.string(),

  // 所在地
  postCode: z.string(),
  fullAddress: z.string(),
  prefecture: z.string(),
  city: z.string(),
  street: z.string(),
  prefectureCode: z.string(),
  cityCode: z.string(),

  // インボイス情報
  invoiceStatus: z.string(),
  invoiceRegistrationDate: z.string(),
  invoiceDisposalDate: z.string(),
  invoiceExpireDate: z.string(),
  invoiceUpdateDate: z.string(),

  // 登記・法人状態
  corporationStatus: z.string(),
  closeDate: z.string(),
  closeCause: z.string(),
  successorCorporateNumber: z.string(),
  assignmentDate: z.string(),
  corporateUpdateDate: z.string(),

  // 英語表記
  enName: z.string(),
  enAddress: z.string(),

  // 監査メタ情報
  checkedAt: z.string(),
});

export type FieldMappings = z.infer<typeof FieldMappingsV1Schema>;

export const StatusLabelsV1Schema = z.object({
  invoiceValid: z.string(),
  invoiceUnregistered: z.string(),
  invoiceScheduled: z.string(),
  invoiceDisposed: z.string(),
  invoiceDisposalScheduled: z.string(),
  invoiceExpired: z.string(),
  invoiceExpiryScheduled: z.string(),
  corporationActive: z.string(),
  corporationClosed: z.string(),
  entityCorporation: z.string(),
  entityIndividual: z.string(),
});

export type StatusLabels = z.infer<typeof StatusLabelsV1Schema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),

  // 入力トリガー
  corporateNumberFieldCode: z.string(),
  invoiceNumberFieldCode: z.string(),
  triggerOnChange: z.boolean(),
  triggerOnButton: z.boolean(),
  buttonSpaceId: z.string(),
  buttonLabel: z.string(),

  // 相互補完・正規化・検証
  crossLookupInvoiceFromCorporate: z.boolean(),
  crossLookupCorporateFromInvoice: z.boolean(),
  normalizeInput: z.boolean(),
  writeBackNormalizedInput: z.boolean(),
  validateCheckDigit: z.boolean(),

  // 上書き・クリア制御
  overwriteMode: z.enum(OVERWRITE_MODES),
  clearOnNotFound: z.boolean(),

  // フォーマットオプション
  postCodeFormat: z.enum(POST_CODE_FORMATS),
  addressNumberStyle: z.enum(ADDRESS_NUMBER_STYLES),
  fullAddressSeparator: z.enum(FULL_ADDRESS_SEPARATORS),
  kanaStyle: z.enum(KANA_STYLES),

  // 警告・エラー通知
  warnOnInvalidInvoice: z.boolean(),
  warnOnClosedCorporation: z.boolean(),
  setFieldErrorOnInvalidInput: z.boolean(),

  // フィールドマッピング
  mappings: FieldMappingsV1Schema,

  // ステータス出力ラベル
  statusLabels: StatusLabelsV1Schema,
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginCommonConfigV1Schema = z.object({
  /** 国税庁 Web-API アプリケーションID（共通） */
  applicationId: z.string(),
  /** インボイス Web-API 用のアプリケーションIDを個別に指定するか */
  useSeparateInvoiceApplicationId: z.boolean(),
  /** インボイス Web-API 用アプリケーションID（個別指定時） */
  invoiceApplicationId: z.string(),
  /** 法人番号システム Web-API を有効化 */
  enableCorporateApi: z.boolean(),
  /** 適格請求書発行事業者公表システム Web-API を有効化 */
  enableInvoiceApi: z.boolean(),
  /** セッション内メモリキャッシュを有効化 */
  enableCache: z.boolean(),
  /** 上級者向け: 法人番号 Web-API カスタムベース URL */
  customCorporateApiBaseUrl: z.string(),
  /** 上級者向け: インボイス Web-API カスタムベース URL */
  customInvoiceApiBaseUrl: z.string(),
  /** 上級者向け: カスタムプロキシ認証ヘッダー名（値は setProxyConfig で秘匿保存） */
  customProxyAuthHeaderName: z.string(),
});

export type PluginCommonConfigV1 = z.infer<typeof PluginCommonConfigV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: PluginCommonConfigV1Schema,
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCommonConfig = PluginCommonConfigV1;
export type PluginCondition = PluginConditionV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const createEmptyMappings = (): FieldMappings => ({
  name: '',
  kana: '',
  tradeName: '',
  corporateNumber: '',
  invoiceNumber: '',
  corporateKind: '',
  entityType: '',
  postCode: '',
  fullAddress: '',
  prefecture: '',
  city: '',
  street: '',
  prefectureCode: '',
  cityCode: '',
  invoiceStatus: '',
  invoiceRegistrationDate: '',
  invoiceDisposalDate: '',
  invoiceExpireDate: '',
  invoiceUpdateDate: '',
  corporationStatus: '',
  closeDate: '',
  closeCause: '',
  successorCorporateNumber: '',
  assignmentDate: '',
  corporateUpdateDate: '',
  enName: '',
  enAddress: '',
  checkedAt: '',
});

export const createDefaultStatusLabels = (): StatusLabels => ({
  invoiceValid: '登録済',
  invoiceUnregistered: '未登録',
  invoiceScheduled: '登録予定',
  invoiceDisposed: '取消済',
  invoiceDisposalScheduled: '取消予定',
  invoiceExpired: '失効済',
  invoiceExpiryScheduled: '失効予定',
  corporationActive: '存続中',
  corporationClosed: '閉鎖済',
  entityCorporation: '法人',
  entityIndividual: '個人',
});

export const createDefaultCommonConfig = (): PluginCommonConfig => ({
  applicationId: '',
  useSeparateInvoiceApplicationId: false,
  invoiceApplicationId: '',
  enableCorporateApi: true,
  enableInvoiceApi: true,
  enableCache: true,
  customCorporateApiBaseUrl: '',
  customInvoiceApiBaseUrl: '',
  customProxyAuthHeaderName: '',
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  corporateNumberFieldCode: '',
  invoiceNumberFieldCode: '',
  triggerOnChange: true,
  triggerOnButton: false,
  buttonSpaceId: '',
  buttonLabel: '国税庁APIから取得',
  crossLookupInvoiceFromCorporate: true,
  crossLookupCorporateFromInvoice: true,
  normalizeInput: true,
  writeBackNormalizedInput: true,
  validateCheckDigit: true,
  overwriteMode: 'always',
  clearOnNotFound: false,
  postCodeFormat: 'withHyphen',
  addressNumberStyle: 'halfWidth',
  fullAddressSeparator: 'none',
  kanaStyle: 'fullWidth',
  warnOnInvalidInvoice: true,
  warnOnClosedCorporation: true,
  setFieldErrorOnInvalidInput: true,
  mappings: createEmptyMappings(),
  statusLabels: createDefaultStatusLabels(),
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  common: createDefaultCommonConfig(),
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンや部分欠落の設定を最新スキーマへ安全にマイグレーションする。
 */
export const migrateConfig = (config: unknown): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }

  if (typeof config !== 'object' || config === null) {
    return createConfig();
  }

  const raw = config as Record<string, unknown>;
  const defaults = createConfig();

  const rawCommon =
    typeof raw.common === 'object' && raw.common !== null
      ? (raw.common as Record<string, unknown>)
      : {};

  const mergedCommon = PluginCommonConfigV1Schema.safeParse({
    ...defaults.common,
    ...rawCommon,
  });

  const rawConditions = Array.isArray(raw.conditions) ? raw.conditions : [];
  const mergedConditions: PluginCondition[] = rawConditions
    .map((item) => {
      if (typeof item !== 'object' || item === null) {
        return null;
      }
      const rawCond = item as Record<string, unknown>;
      const baseCond = getNewCondition();
      const rawMappings =
        typeof rawCond.mappings === 'object' && rawCond.mappings !== null
          ? (rawCond.mappings as Record<string, unknown>)
          : {};
      const rawStatusLabels =
        typeof rawCond.statusLabels === 'object' && rawCond.statusLabels !== null
          ? (rawCond.statusLabels as Record<string, unknown>)
          : {};

      const candidate = PluginConditionV1Schema.safeParse({
        ...baseCond,
        ...rawCond,
        mappings: {
          ...baseCond.mappings,
          ...rawMappings,
        },
        statusLabels: {
          ...baseCond.statusLabels,
          ...rawStatusLabels,
        },
      });
      return candidate.success ? candidate.data : null;
    })
    .filter((cond): cond is PluginCondition => cond !== null);

  return {
    version: 1,
    common: mergedCommon.success ? mergedCommon.data : defaults.common,
    conditions: mergedConditions.length > 0 ? mergedConditions : [getNewCondition()],
  };
};
