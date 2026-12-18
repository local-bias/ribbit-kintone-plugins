import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { TemplateAppConfig } from '@/schema/plugin-config';

export type TemplateAppRoleKey =
  | 'nameFieldCode'
  | 'dataFieldCode'
  | 'categoryFieldCode'
  | 'descriptionFieldCode'
  | 'targetAppIdFieldCode'
  | 'scopeFieldCode';

export type TemplateAppFieldDefinition = Readonly<{
  roleKey: TemplateAppRoleKey;
  code: string;
  label: string;
  type: 'SINGLE_LINE_TEXT' | 'MULTI_LINE_TEXT';
  required: boolean;
  defaultValue?: string;
}>;

/**
 * テンプレート管理アプリ自動生成時の標準フィールド定義。
 */
export const TEMPLATE_APP_FIELD_DEFINITIONS: readonly TemplateAppFieldDefinition[] = [
  {
    roleKey: 'nameFieldCode',
    code: 'template_name',
    label: 'テンプレート名',
    type: 'SINGLE_LINE_TEXT',
    required: true,
  },
  {
    roleKey: 'categoryFieldCode',
    code: 'template_category',
    label: 'カテゴリ',
    type: 'SINGLE_LINE_TEXT',
    required: false,
  },
  {
    roleKey: 'descriptionFieldCode',
    code: 'template_description',
    label: '説明',
    type: 'MULTI_LINE_TEXT',
    required: false,
  },
  {
    roleKey: 'targetAppIdFieldCode',
    code: 'target_app_id',
    label: '対象アプリID',
    type: 'SINGLE_LINE_TEXT',
    required: false,
  },
  {
    roleKey: 'scopeFieldCode',
    code: 'template_scope',
    label: '対象範囲',
    type: 'SINGLE_LINE_TEXT',
    required: false,
  },
  {
    roleKey: 'dataFieldCode',
    code: 'template_data',
    label: 'テンプレートデータ (JSON)',
    type: 'MULTI_LINE_TEXT',
    required: true,
  },
] as const;

export const toKintoneFormFieldProperties = (
  definitions: readonly TemplateAppFieldDefinition[]
): Record<string, Record<string, unknown>> => {
  const properties: Record<string, Record<string, unknown>> = {};
  for (const def of definitions) {
    properties[def.code] = {
      type: def.type,
      code: def.code,
      label: def.label,
      required: def.required,
      defaultValue: def.defaultValue ?? '',
    };
  }
  return properties;
};

const ROLE_ALLOWED_TYPES: Record<TemplateAppRoleKey, readonly string[]> = {
  nameFieldCode: ['SINGLE_LINE_TEXT'],
  dataFieldCode: ['MULTI_LINE_TEXT'],
  categoryFieldCode: ['SINGLE_LINE_TEXT'],
  descriptionFieldCode: ['MULTI_LINE_TEXT', 'SINGLE_LINE_TEXT'],
  targetAppIdFieldCode: ['SINGLE_LINE_TEXT', 'NUMBER'],
  scopeFieldCode: ['SINGLE_LINE_TEXT'],
};

/**
 * 既存アプリのフィールド一覧から標準コードと一致する役割を自動マッピングする。
 */
export const autoMapTemplateAppFields = (
  appId: string,
  fields: readonly kintoneAPI.FieldProperty[]
): TemplateAppConfig => {
  const byCode = new Map(fields.map((f) => [f.code, f]));
  const pick = (roleKey: TemplateAppRoleKey): string => {
    const def = TEMPLATE_APP_FIELD_DEFINITIONS.find((item) => item.roleKey === roleKey);
    if (!def) return '';
    const found = byCode.get(def.code);
    if (found && ROLE_ALLOWED_TYPES[roleKey].includes(found.type)) {
      return found.code;
    }
    return '';
  };

  return {
    appId,
    nameFieldCode: pick('nameFieldCode'),
    dataFieldCode: pick('dataFieldCode'),
    categoryFieldCode: pick('categoryFieldCode'),
    descriptionFieldCode: pick('descriptionFieldCode'),
    targetAppIdFieldCode: pick('targetAppIdFieldCode'),
    scopeFieldCode: pick('scopeFieldCode'),
  };
};

/**
 * テンプレート管理アプリ設定内で重複割り当てされているフィールドコード一覧を返す。
 */
export const findDuplicateTemplateAppFieldCodes = (templateApp: TemplateAppConfig): string[] => {
  const codes = [
    templateApp.nameFieldCode,
    templateApp.dataFieldCode,
    templateApp.categoryFieldCode,
    templateApp.descriptionFieldCode,
    templateApp.targetAppIdFieldCode,
    templateApp.scopeFieldCode,
  ]
    .map((code) => code.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const code of codes) {
    if (seen.has(code)) {
      duplicates.add(code);
    } else {
      seen.add(code);
    }
  }
  return Array.from(duplicates);
};
