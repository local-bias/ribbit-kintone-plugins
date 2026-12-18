import { z } from 'zod';
import { TargetScopeSchema } from './plugin-config';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const isSafeFieldCode = (code: string): boolean => code !== '' && !FORBIDDEN_KEYS.has(code);

export const TemplateFieldEntrySchema = z.object({
  /** kintone フィールド型（手動記述JSONでは省略可） */
  type: z.string().optional(),
  /** フィールド値 */
  value: z.unknown(),
});

export type TemplateFieldEntry = z.infer<typeof TemplateFieldEntrySchema>;

export const TemplatePayloadV1Schema = z.object({
  version: z.literal(1),
  scope: TargetScopeSchema,
  fieldCodes: z.array(z.string()).optional(),
  fields: z.record(z.string(), TemplateFieldEntrySchema),
});

export type TemplatePayloadV1 = z.infer<typeof TemplatePayloadV1Schema>;

export type ParsedTemplatePayloadResult =
  | { ok: true; payload: TemplatePayloadV1 }
  | { ok: false; reason: 'empty' | 'invalid-json' | 'invalid-schema'; detail: string };

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const sanitizeFieldEntries = (
  source: Record<string, TemplateFieldEntry>
): Record<string, TemplateFieldEntry> => {
  const safe: Record<string, TemplateFieldEntry> = {};
  for (const [code, entry] of Object.entries(source)) {
    if (!Object.hasOwn(source, code) || !isSafeFieldCode(code)) {
      continue;
    }
    safe[code] = entry;
  }
  return safe;
};

/**
 * テンプレート管理アプリのJSON文字列を安全にパースする。
 * 標準 V1 形式に加え、管理アプリで手入力された簡易マップ形式も寛容に読み取る。
 * プロトタイプ汚染キー（__proto__ / constructor / prototype）は常に除外する。
 */
export const parseTemplatePayload = (raw: string): ParsedTemplatePayloadResult => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty', detail: 'テンプレートデータが空です。' };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch (error) {
    return {
      ok: false,
      reason: 'invalid-json',
      detail: error instanceof Error ? error.message : 'JSON の構文が不正です。',
    };
  }

  // 1. 標準 V1 スキーマ
  const v1Result = TemplatePayloadV1Schema.safeParse(parsedJson);
  if (v1Result.success) {
    const safeFields = sanitizeFieldEntries(v1Result.data.fields);
    const safeFieldCodes = v1Result.data.fieldCodes?.filter(isSafeFieldCode);
    return {
      ok: true,
      payload: {
        version: 1,
        scope: v1Result.data.scope,
        ...(safeFieldCodes ? { fieldCodes: safeFieldCodes } : {}),
        fields: safeFields,
      },
    };
  }

  // 2. フォールバック: { fields: { [code]: { type?, value } | primitive } }
  if (isPlainRecord(parsedJson) && isPlainRecord(parsedJson.fields)) {
    const normalizedFields: Record<string, TemplateFieldEntry> = {};
    for (const [code, entry] of Object.entries(parsedJson.fields)) {
      if (!Object.hasOwn(parsedJson.fields, code) || !isSafeFieldCode(code)) {
        continue;
      }
      if (isPlainRecord(entry) && Object.hasOwn(entry, 'value')) {
        normalizedFields[code] = {
          type: typeof entry.type === 'string' ? entry.type : undefined,
          value: entry.value,
        };
      } else {
        normalizedFields[code] = { value: entry };
      }
    }
    const scope =
      parsedJson.scope === 'specific' || parsedJson.scope === 'all' ? parsedJson.scope : 'all';
    const fieldCodes = Array.isArray(parsedJson.fieldCodes)
      ? parsedJson.fieldCodes.filter(
          (item): item is string => typeof item === 'string' && isSafeFieldCode(item)
        )
      : Object.keys(normalizedFields);
    return {
      ok: true,
      payload: {
        version: 1,
        scope,
        fieldCodes,
        fields: normalizedFields,
      },
    };
  }

  // 3. フォールバック: トップレベルが { [fieldCode]: { value } | primitive }
  if (isPlainRecord(parsedJson)) {
    const entries = Object.entries(parsedJson);
    if (entries.length === 0) {
      return {
        ok: true,
        payload: { version: 1, scope: 'all', fieldCodes: [], fields: {} },
      };
    }
    const normalizedFields: Record<string, TemplateFieldEntry> = {};
    for (const [code, entry] of entries) {
      if (!Object.hasOwn(parsedJson, code) || !isSafeFieldCode(code)) {
        continue;
      }
      if (isPlainRecord(entry) && Object.hasOwn(entry, 'value')) {
        normalizedFields[code] = {
          type: typeof entry.type === 'string' ? entry.type : undefined,
          value: entry.value,
        };
      } else {
        normalizedFields[code] = { value: entry };
      }
    }
    return {
      ok: true,
      payload: {
        version: 1,
        scope: 'all',
        fieldCodes: Object.keys(normalizedFields),
        fields: normalizedFields,
      },
    };
  }

  return {
    ok: false,
    reason: 'invalid-schema',
    detail: 'テンプレートデータの形式が不正です。オブジェクト形式の JSON が必要です。',
  };
};

/**
 * TemplatePayloadV1 を整形済み JSON 文字列へシリアライズする。
 */
export const serializeTemplatePayload = (payload: TemplatePayloadV1): string =>
  JSON.stringify(payload, null, 2);
