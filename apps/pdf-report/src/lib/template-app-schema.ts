import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { TemplateAppConfig } from '@/schema/plugin-config';

export type TemplateAppFieldKey = keyof Omit<TemplateAppConfig, 'appId'>;

export type TemplateAppFieldDefinition = {
  /** kintone フィールドコード */
  code: string;
  /** TemplateAppConfig 上の対応付けキー */
  mappingKey: TemplateAppFieldKey;
  /** kintone フォーム上に作成するラベル */
  label: string;
  /** 自動作成時に作成するフィールド型 */
  type: 'SINGLE_LINE_TEXT' | 'MULTI_LINE_TEXT' | 'FILE';
  /** 自動割り当てで許容するフィールド型 */
  allowedTypes: readonly string[];
  required: boolean;
};

/**
 * テンプレート管理アプリの標準フィールド定義（プラグイン同梱の唯一の正本）
 */
export const TEMPLATE_APP_FIELD_DEFINITIONS: readonly TemplateAppFieldDefinition[] = [
  {
    code: 'template_name',
    mappingKey: 'nameFieldCode',
    label: 'テンプレート名',
    type: 'SINGLE_LINE_TEXT',
    allowedTypes: ['SINGLE_LINE_TEXT'],
    required: true,
  },
  {
    code: 'template_json',
    mappingKey: 'schemaFieldCode',
    label: 'テンプレート定義JSON',
    type: 'MULTI_LINE_TEXT',
    allowedTypes: ['MULTI_LINE_TEXT', 'FILE'],
    required: false,
  },
  {
    code: 'base_pdf',
    mappingKey: 'basePdfFieldCode',
    label: 'ベースPDF',
    type: 'FILE',
    allowedTypes: ['FILE'],
    required: false,
  },
  {
    code: 'continuation_pdf',
    mappingKey: 'continuationPdfFieldCode',
    label: '続紙PDF',
    type: 'FILE',
    allowedTypes: ['FILE'],
    required: false,
  },
  {
    code: 'custom_font',
    mappingKey: 'fontFieldCode',
    label: 'カスタムフォント',
    type: 'FILE',
    allowedTypes: ['FILE'],
    required: false,
  },
];

/**
 * kintone REST API (`POST /k/v1/preview/app/form/fields.json`) 用の `properties` を組み立てます
 */
export const toKintoneFormFieldProperties = (
  definitions: readonly TemplateAppFieldDefinition[]
): Record<string, Record<string, unknown>> =>
  Object.fromEntries(
    definitions.map((def) => [
      def.code,
      {
        type: def.type,
        code: def.code,
        label: def.label,
        required: def.required,
      },
    ])
  );

/**
 * 選択した管理アプリのフィールド一覧から、未割り当て項目の標準コード自動対応付け差分を作成します
 *
 * - 既に有効なフィールド（存在かつ許容型一致）が割り当て済みの項目は上書きしません。
 */
export const buildAutoMappingPatch = (
  current: TemplateAppConfig,
  fields: readonly kintoneAPI.FieldProperty[]
): Partial<Omit<TemplateAppConfig, 'appId'>> => {
  const byCode = new Map(fields.map((field) => [field.code, field]));
  const usedCodes = new Set<string>();
  const resolved = new Set<TemplateAppFieldKey>();
  const patch: Partial<Omit<TemplateAppConfig, 'appId'>> = {};

  for (const def of TEMPLATE_APP_FIELD_DEFINITIONS) {
    const mapped = current[def.mappingKey];
    const existing = mapped !== '' ? byCode.get(mapped) : undefined;
    if (existing && def.allowedTypes.includes(existing.type) && !usedCodes.has(mapped)) {
      usedCodes.add(mapped);
      resolved.add(def.mappingKey);
    }
  }

  for (const def of TEMPLATE_APP_FIELD_DEFINITIONS) {
    if (resolved.has(def.mappingKey)) continue;
    const matched = byCode.get(def.code);
    if (matched && def.allowedTypes.includes(matched.type) && !usedCodes.has(matched.code)) {
      usedCodes.add(matched.code);
      if (current[def.mappingKey] !== matched.code) {
        patch[def.mappingKey] = matched.code;
      }
    }
  }

  return patch;
};

/**
 * 新規に自動作成したテンプレート管理アプリ向けに、全フィールド割り当てを既定構成で構築します
 */
export const buildFreshStandardTemplateAppConfig = (
  appId: string,
  fields: readonly kintoneAPI.FieldProperty[]
): TemplateAppConfig => {
  const empty: TemplateAppConfig = {
    appId,
    nameFieldCode: '',
    basePdfFieldCode: '',
    continuationPdfFieldCode: '',
    schemaFieldCode: '',
    fontFieldCode: '',
  };
  return {
    ...empty,
    ...buildAutoMappingPatch(empty, fields),
  };
};

/** 管理アプリの設定画面パスを返します */
export const buildTemplateAppSettingsPath = (appId: string, spaceId: string): string => {
  if (!/^\d+$/.test(appId)) {
    throw new Error(`Invalid appId: ${appId}`);
  }
  if (spaceId !== '' && !/^\d+$/.test(spaceId)) {
    throw new Error(`Invalid spaceId: ${spaceId}`);
  }
  const prefix = spaceId === '' ? '/k' : `/k/guest/${spaceId}`;
  return `${prefix}/admin/app/flow?app=${appId}#section=settings`;
};
