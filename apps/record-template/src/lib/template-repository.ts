import {
  addRecord,
  getAllRecords,
  getRecord,
  type kintoneAPI,
  updateRecord,
} from '@konomi-app/kintone-utilities';
import { escapeQueryValue } from '@repo/utils';
import type { TargetScope, TemplateAppConfig } from '@/schema/plugin-config';
import {
  parseTemplatePayload,
  serializeTemplatePayload,
  type TemplatePayloadV1,
} from '@/schema/template-payload';

export type TemplateSummary = Readonly<{
  recordId: string;
  name: string;
  category: string;
  description: string;
  targetAppId: string;
  scope: TargetScope;
  fieldCount: number;
  hasValidPayload: boolean;
}>;

export type TemplateRecord = TemplateSummary &
  Readonly<{
    rawData: string;
    payload: TemplatePayloadV1 | null;
    parseError?: string;
  }>;

const SAFE_QUERY_FIELD_CODE_PATTERN = /^[^\s"()=<>!,]+$/;

export const escapeKintoneQueryString = (value: string): string => escapeQueryValue(value);

/**
 * テンプレート一覧取得用の安全な kintone REST API クエリを組み立てる。
 */
export const buildTemplateListQuery = (params: {
  templateApp: TemplateAppConfig;
  currentAppId?: string;
  categoryFilter?: string;
}): string => {
  const { templateApp, currentAppId, categoryFilter } = params;
  const clauses: string[] = [];

  const targetField = templateApp.targetAppIdFieldCode.trim();
  const normalizedAppId = currentAppId?.trim() ?? '';
  if (
    targetField &&
    SAFE_QUERY_FIELD_CODE_PATTERN.test(targetField) &&
    /^\d+$/.test(normalizedAppId)
  ) {
    clauses.push(`(${targetField} = "${normalizedAppId}" or ${targetField} = "")`);
  }

  const categoryField = templateApp.categoryFieldCode.trim();
  const normalizedCategory = categoryFilter?.trim() ?? '';
  if (categoryField && SAFE_QUERY_FIELD_CODE_PATTERN.test(categoryField) && normalizedCategory) {
    clauses.push(`${categoryField} = "${escapeKintoneQueryString(normalizedCategory)}"`);
  }

  return clauses.join(' and ');
};

const readStringField = (record: kintoneAPI.RecordData, fieldCode: string | undefined): string => {
  if (!fieldCode) return '';
  const field = record[fieldCode];
  if (!field || field.value === null || field.value === undefined) return '';
  if (typeof field.value === 'string') return field.value;
  if (typeof field.value === 'number') return String(field.value);
  return '';
};

const normalizeScopeLabel = (raw: string, fallback: TargetScope): TargetScope => {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'specific' || normalized === '特定フィールド' || normalized === '一部') {
    return 'specific';
  }
  if (normalized === 'all' || normalized === '全フィールド' || normalized === 'すべて') {
    return 'all';
  }
  return fallback;
};

const mapRecordToTemplate = (
  record: kintoneAPI.RecordData,
  templateApp: TemplateAppConfig
): TemplateRecord => {
  const recordId = readStringField(record, '$id');
  const name = readStringField(record, templateApp.nameFieldCode) || `テンプレート #${recordId}`;
  const rawData = readStringField(record, templateApp.dataFieldCode);
  const category = readStringField(record, templateApp.categoryFieldCode);
  const description = readStringField(record, templateApp.descriptionFieldCode);
  const targetAppId = readStringField(record, templateApp.targetAppIdFieldCode).trim();
  const scopeLabel = readStringField(record, templateApp.scopeFieldCode);

  const parsed = parseTemplatePayload(rawData);
  const payload = parsed.ok ? parsed.payload : null;
  const scope = normalizeScopeLabel(scopeLabel, payload?.scope ?? 'all');
  const fieldCount = payload ? Object.keys(payload.fields).length : 0;

  return {
    recordId,
    name,
    category,
    description,
    targetAppId,
    scope,
    fieldCount,
    hasValidPayload: parsed.ok,
    rawData,
    payload,
    parseError: parsed.ok ? undefined : parsed.detail,
  };
};

const collectFetchFields = (templateApp: TemplateAppConfig): string[] => {
  const fields = new Set<string>(['$id']);
  const candidates = [
    templateApp.nameFieldCode,
    templateApp.dataFieldCode,
    templateApp.categoryFieldCode,
    templateApp.descriptionFieldCode,
    templateApp.targetAppIdFieldCode,
    templateApp.scopeFieldCode,
  ];
  for (const code of candidates) {
    const trimmed = code.trim();
    if (trimmed) {
      fields.add(trimmed);
    }
  }
  return Array.from(fields);
};

/**
 * テンプレート管理アプリから利用可能なテンプレート一覧を取得する。
 * サーバー側クエリで不要レコードの転送を抑えつつ、クライアント側でも二重フィルタを行う。
 */
export const fetchTemplateList = async (params: {
  templateApp: TemplateAppConfig;
  currentAppId?: string;
  categoryFilter?: string;
  guestSpaceId?: string;
}): Promise<TemplateRecord[]> => {
  const { templateApp, currentAppId, categoryFilter, guestSpaceId } = params;
  const appId = templateApp.appId.trim();
  if (!appId || !templateApp.nameFieldCode.trim() || !templateApp.dataFieldCode.trim()) {
    return [];
  }

  const query = buildTemplateListQuery({ templateApp, currentAppId, categoryFilter });
  const records = await getAllRecords({
    app: appId,
    query: query || undefined,
    fields: collectFetchFields(templateApp),
    guestSpaceId,
  });

  const normalizedCurrentAppId = currentAppId?.trim() ?? '';
  const normalizedCategory = categoryFilter?.trim() ?? '';

  return records
    .map((record) => mapRecordToTemplate(record, templateApp))
    .filter((item) => {
      if (templateApp.targetAppIdFieldCode.trim() && normalizedCurrentAppId) {
        if (item.targetAppId !== '' && item.targetAppId !== normalizedCurrentAppId) {
          return false;
        }
      }
      if (normalizedCategory && templateApp.categoryFieldCode.trim()) {
        if (item.category.trim() !== normalizedCategory) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => Number(b.recordId) - Number(a.recordId));
};

/**
 * 指定レコードIDのテンプレートを1件取得する。
 */
export const fetchTemplateById = async (params: {
  templateApp: TemplateAppConfig;
  recordId: string;
  guestSpaceId?: string;
}): Promise<TemplateRecord> => {
  const { templateApp, recordId, guestSpaceId } = params;
  const record = await getRecord({
    app: templateApp.appId.trim(),
    id: recordId.trim(),
    guestSpaceId,
  });
  return mapRecordToTemplate(record, templateApp);
};

export type SaveTemplateInput = {
  templateApp: TemplateAppConfig;
  name: string;
  payload: TemplatePayloadV1;
  category?: string;
  description?: string;
  targetAppId?: string;
  guestSpaceId?: string;
};

const buildSaveRecordBody = (input: SaveTemplateInput): Record<string, { value: string }> => {
  const { templateApp } = input;
  const record: Record<string, { value: string }> = {};
  // 任意フィールドを先に設定し、必須フィールド（name / data）が上書きされないようにする
  if (templateApp.categoryFieldCode.trim() && input.category !== undefined) {
    record[templateApp.categoryFieldCode.trim()] = { value: input.category.trim() };
  }
  if (templateApp.descriptionFieldCode.trim() && input.description !== undefined) {
    record[templateApp.descriptionFieldCode.trim()] = { value: input.description.trim() };
  }
  if (templateApp.targetAppIdFieldCode.trim() && input.targetAppId !== undefined) {
    record[templateApp.targetAppIdFieldCode.trim()] = { value: input.targetAppId.trim() };
  }
  if (templateApp.scopeFieldCode.trim()) {
    record[templateApp.scopeFieldCode.trim()] = { value: input.payload.scope };
  }
  record[templateApp.nameFieldCode.trim()] = { value: input.name.trim() };
  record[templateApp.dataFieldCode.trim()] = { value: serializeTemplatePayload(input.payload) };
  return record;
};

/**
 * 新規テンプレートレコードをテンプレート管理アプリへ保存する。
 */
export const createTemplateRecord = async (
  input: SaveTemplateInput
): Promise<{ id: string; revision: string }> => {
  const result = await addRecord({
    app: input.templateApp.appId.trim(),
    record: buildSaveRecordBody(input),
    guestSpaceId: input.guestSpaceId,
  });
  return { id: String(result.id), revision: String(result.revision) };
};

/**
 * 既存のテンプレートレコードを上書き更新する。
 */
export const updateTemplateRecord = async (
  input: SaveTemplateInput & { recordId: string }
): Promise<{ revision: string }> => {
  const result = await updateRecord({
    app: input.templateApp.appId.trim(),
    id: input.recordId.trim(),
    record: buildSaveRecordBody(input),
    guestSpaceId: input.guestSpaceId,
  });
  return { revision: String(result.revision) };
};
