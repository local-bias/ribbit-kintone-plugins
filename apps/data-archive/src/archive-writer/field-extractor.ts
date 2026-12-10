import {
  type CanonicalAddress,
  type CanonicalCurrencyValue,
  type CanonicalEntity,
  type CanonicalFieldType,
  type CanonicalFieldValue,
  type CanonicalFileRef,
  type CanonicalRecordInput,
  type CanonicalSubtableRow,
  type NormalizedField,
  type NormalizedSubtableField,
  normalizeDateTimeForIndex,
  normalizeTemporalValueForIndex,
  type RecordBodyFormat,
  resolveFieldType,
} from '@herita/archive-format';
import {
  bodyToSearchText,
  collectAnnotationSearchParts,
  type ExtractedCommentRow,
  type ExtractedHistoryRow,
  extractCommentRows,
  extractHistoryRows,
  resolveBodyFormat,
  stripHtmlForSearch,
} from './annotation-extractor';

export type { DiscoveredAttachmentRef } from './attachment-refs';
export { collectAttachmentRefsFromRecords } from './attachment-refs';

export type ExtractedRecordMeta = {
  recordId: string;
  revision: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  creatorId: string | null;
  creatorName: string | null;
  modifierId: string | null;
  modifierName: string | null;
  fieldsJson: string;
  bodyFormat: RecordBodyFormat | null;
  body: string | null;
  sourceRawJson: string | null;
};

export type ExtractedFieldValueRow = {
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  valueType: CanonicalFieldType;
  textValue: string | null;
  numValue: number | null;
  dateValue: string | null;
  rawValueJson: string | null;
};

export type ExtractedRecordBundle = {
  meta: ExtractedRecordMeta;
  fieldValues: ExtractedFieldValueRow[];
  comments: ExtractedCommentRow[];
  history: ExtractedHistoryRow[];
  searchText: string;
  invalidTemporalValueCount: number;
};

const TEMPORAL_FIELD_TYPES = new Set<CanonicalFieldType>([
  'date',
  'time',
  'datetime',
  'created_at',
  'updated_at',
]);

const ENTITY_FIELD_TYPES = new Set<CanonicalFieldType>([
  'user',
  'group',
  'created_by',
  'updated_by',
]);

const NUMERIC_FIELD_TYPES = new Set<CanonicalFieldType>([
  'number',
  'currency',
  'percent',
  'duration',
  'rating',
  'autonumber',
]);

const ADDRESS_PART_KEYS = ['postalCode', 'country', 'region', 'city', 'street'] as const;

const isRecordObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const toNullableString = (v: unknown): string | null =>
  typeof v === 'string' && v.length > 0 ? v : null;

const parseFiniteNumber = (v: unknown): number | null => {
  if (typeof v === 'number') {
    return Number.isFinite(v) ? v : null;
  }
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const inferFallbackFieldType = (value: CanonicalFieldValue): CanonicalFieldType => {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'text';
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === 'string')) return 'multi_select';
    return 'json';
  }
  return 'json';
};

type FieldValueContext = {
  rows: ExtractedFieldValueRow[];
  searchParts: string[];
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  valueType: CanonicalFieldType;
  fieldFormat: 'html' | 'markdown' | undefined;
  optionLabelByValue: ReadonlyMap<string, string>;
  stats: { invalidTemporalValueCount: number };
};

const pushRow = (
  ctx: FieldValueContext,
  values: Pick<ExtractedFieldValueRow, 'textValue' | 'numValue' | 'dateValue' | 'rawValueJson'>
): void => {
  ctx.rows.push({
    recordId: ctx.recordId,
    fieldCode: ctx.fieldCode,
    subtableCode: ctx.subtableCode,
    rowId: ctx.rowId,
    valueType: ctx.valueType,
    ...values,
  });
};

const pushSearchTerm = (ctx: FieldValueContext, term: string | null): void => {
  if (!term) return;
  ctx.searchParts.push(term);
  const label = ctx.optionLabelByValue.get(term);
  if (label && label !== term) ctx.searchParts.push(label);
};

const pushEntity = (ctx: FieldValueContext, entity: CanonicalEntity): void => {
  const id = toNullableString(entity.id);
  const code = toNullableString(entity.code);
  const name = toNullableString(entity.name);
  const email = toNullableString(entity.email);
  const primary = id ?? code ?? email ?? name;
  if (!primary) return;
  pushRow(ctx, {
    textValue: primary,
    numValue: null,
    dateValue: null,
    rawValueJson: JSON.stringify(entity),
  });
  if (name) ctx.searchParts.push(name);
  if (code && code !== name) ctx.searchParts.push(code);
  if (email && email !== name && email !== code) ctx.searchParts.push(email);
  if (id && id !== name && id !== code && id !== email) ctx.searchParts.push(id);
};

const pushReferenceItem = (ctx: FieldValueContext, item: unknown): void => {
  if (typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))) {
    const key = String(item);
    if (key.length === 0) return;
    pushRow(ctx, {
      textValue: key,
      numValue: parseFiniteNumber(key),
      dateValue: null,
      rawValueJson: null,
    });
    ctx.searchParts.push(key);
    return;
  }
  if (!isRecordObject(item)) return;
  const key = toNullableString(item.key);
  if (!key) return;
  pushRow(ctx, {
    textValue: key,
    numValue: parseFiniteNumber(key),
    dateValue: null,
    rawValueJson: JSON.stringify(item),
  });
  ctx.searchParts.push(key);
  const label = toNullableString(item.label);
  if (label && label !== key) ctx.searchParts.push(label);
};

const formatAddressText = (address: CanonicalAddress): string | null => {
  const formatted = toNullableString(address.formatted);
  if (formatted) return formatted;
  const parts = ADDRESS_PART_KEYS.map((key) => toNullableString(address[key])).filter(
    (part): part is string => part !== null
  );
  return parts.length > 0 ? parts.join(' ') : null;
};

const pushStructuredObject = (ctx: FieldValueContext, value: Record<string, unknown>): boolean => {
  if (ctx.valueType === 'currency' && 'amount' in value) {
    const curr = value as Partial<CanonicalCurrencyValue>;
    const amountNum = parseFiniteNumber(curr.amount);
    const amountText =
      typeof curr.amount === 'string'
        ? curr.amount.trim()
        : amountNum !== null
          ? String(amountNum)
          : null;
    const currencyCode = toNullableString(curr.currency);
    const textValue =
      amountText && currencyCode ? `${amountText} ${currencyCode}` : (amountText ?? currencyCode);
    pushRow(ctx, {
      textValue,
      numValue: amountNum,
      dateValue: null,
      rawValueJson: JSON.stringify(value),
    });
    if (textValue) ctx.searchParts.push(textValue);
    return true;
  }
  if (ctx.valueType === 'address') {
    const text = formatAddressText(value as CanonicalAddress);
    pushRow(ctx, {
      textValue: text,
      numValue: null,
      dateValue: null,
      rawValueJson: JSON.stringify(value),
    });
    if (text) ctx.searchParts.push(text);
    return true;
  }
  if (ctx.valueType === 'geo') {
    const lat = parseFiniteNumber(value.lat);
    const lng = parseFiniteNumber(value.lng);
    const text = lat !== null && lng !== null ? `${lat},${lng}` : null;
    pushRow(ctx, {
      textValue: text,
      numValue: null,
      dateValue: null,
      rawValueJson: JSON.stringify(value),
    });
    return true;
  }
  return false;
};

const pushStringValue = (ctx: FieldValueContext, value: string): void => {
  if (value.length === 0) return;
  let dateValue: string | null = null;
  if (TEMPORAL_FIELD_TYPES.has(ctx.valueType)) {
    dateValue = normalizeTemporalValueForIndex(ctx.valueType, value) ?? null;
    if (dateValue === null) ctx.stats.invalidTemporalValueCount++;
  }
  const isHtmlRichText = ctx.valueType === 'rich_text' && ctx.fieldFormat !== 'markdown';
  const textValue = isHtmlRichText ? stripHtmlForSearch(value) : value;
  pushRow(ctx, {
    textValue,
    numValue: NUMERIC_FIELD_TYPES.has(ctx.valueType) ? parseFiniteNumber(value) : null,
    dateValue,
    rawValueJson: isHtmlRichText ? JSON.stringify(value) : null,
  });
  if (textValue.length > 0) pushSearchTerm(ctx, textValue);
};

const pushArrayValue = (ctx: FieldValueContext, value: unknown[]): void => {
  if (ENTITY_FIELD_TYPES.has(ctx.valueType)) {
    for (const item of value) {
      if (isRecordObject(item)) pushEntity(ctx, item as CanonicalEntity);
    }
    return;
  }
  if (ctx.valueType === 'file') {
    for (const item of value) {
      if (!isRecordObject(item)) continue;
      const file = item as CanonicalFileRef;
      const name = toNullableString(file.name);
      pushRow(ctx, {
        textValue: name,
        numValue: parseFiniteNumber(file.sizeBytes),
        dateValue: null,
        rawValueJson: JSON.stringify(item),
      });
      if (name) ctx.searchParts.push(name);
    }
    return;
  }
  if (ctx.valueType === 'reference') {
    for (const item of value) pushReferenceItem(ctx, item);
    return;
  }
  if (ctx.valueType === 'multi_select') {
    for (const item of value) {
      const str =
        typeof item === 'string'
          ? item
          : typeof item === 'number' && Number.isFinite(item)
            ? String(item)
            : '';
      if (str.length === 0) continue;
      pushRow(ctx, { textValue: str, numValue: null, dateValue: null, rawValueJson: null });
      pushSearchTerm(ctx, str);
    }
    return;
  }
  pushRow(ctx, {
    textValue: null,
    numValue: null,
    dateValue: null,
    rawValueJson: JSON.stringify(value),
  });
};

const pushFieldValue = (
  base: Omit<FieldValueContext, 'valueType' | 'fieldFormat' | 'optionLabelByValue'>,
  fieldSchema: NormalizedSubtableField | undefined,
  value: CanonicalFieldValue
): void => {
  if (value === null || value === undefined) return;

  const valueType = fieldSchema
    ? resolveFieldType(fieldSchema.type)
    : inferFallbackFieldType(value);
  const optionLabelByValue = new Map<string, string>(
    (fieldSchema?.options ?? []).map((opt) => [opt.value, opt.label])
  );
  const ctx: FieldValueContext = {
    ...base,
    valueType,
    fieldFormat: fieldSchema?.format,
    optionLabelByValue,
  };

  if (typeof value === 'boolean') {
    pushRow(ctx, {
      textValue: value ? 'true' : 'false',
      numValue: value ? 1 : 0,
      dateValue: null,
      rawValueJson: null,
    });
    return;
  }
  if (typeof value === 'string') {
    pushStringValue(ctx, value);
    return;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return;
    const textValue = String(value);
    pushRow(ctx, { textValue, numValue: value, dateValue: null, rawValueJson: null });
    ctx.searchParts.push(textValue);
    return;
  }
  if (Array.isArray(value)) {
    pushArrayValue(ctx, value);
    return;
  }
  if (ENTITY_FIELD_TYPES.has(valueType)) {
    pushEntity(ctx, value as CanonicalEntity);
    return;
  }
  if (valueType === 'reference') {
    pushReferenceItem(ctx, value);
    return;
  }
  if (pushStructuredObject(ctx, value as Record<string, unknown>)) return;

  pushRow(ctx, {
    textValue: null,
    numValue: null,
    dateValue: null,
    rawValueJson: JSON.stringify(value),
  });
};

const normalizeRecordTimestamp = (
  value: string | null | undefined,
  stats: { invalidTemporalValueCount: number }
): string | null => {
  if (!value) return null;
  const normalized = normalizeDateTimeForIndex(value);
  if (normalized === null) {
    stats.invalidTemporalValueCount++;
    return value;
  }
  return normalized;
};

const extractSubtableRows = (
  base: Omit<
    FieldValueContext,
    'valueType' | 'fieldFormat' | 'optionLabelByValue' | 'fieldCode' | 'subtableCode' | 'rowId'
  >,
  subtableCode: string,
  fieldSchema: NormalizedField,
  rows: unknown[]
): void => {
  const subSchemaMap = new Map<string, NormalizedSubtableField>(
    (fieldSchema.subtableFields ?? []).map((sf) => [sf.code, sf])
  );
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const subRow = rows[rowIndex] as CanonicalSubtableRow | undefined;
    if (!subRow || !isRecordObject(subRow) || !isRecordObject(subRow.fields)) continue;
    const rowId =
      typeof subRow.rowId === 'string' && subRow.rowId.length > 0
        ? subRow.rowId
        : String(rowIndex + 1);
    for (const [subFieldCode, subVal] of Object.entries(subRow.fields)) {
      pushFieldValue(
        { ...base, fieldCode: subFieldCode, subtableCode, rowId },
        subSchemaMap.get(subFieldCode),
        subVal
      );
    }
  }
};

export const extractRecordForSqlite = (
  record: CanonicalRecordInput,
  schemaFields: readonly NormalizedField[]
): ExtractedRecordBundle => {
  const fieldSchemaMap = new Map<string, NormalizedField>(schemaFields.map((f) => [f.code, f]));
  const fieldValues: ExtractedFieldValueRow[] = [];
  const searchParts: string[] = [record.recordId];
  const stats = { invalidTemporalValueCount: 0 };

  if (record.creator?.name) searchParts.push(record.creator.name);
  if (record.modifier?.name && record.modifier.name !== record.creator?.name) {
    searchParts.push(record.modifier.name);
  }

  const base = { rows: fieldValues, searchParts, recordId: record.recordId, stats };
  for (const [fieldCode, value] of Object.entries(record.fields)) {
    if (value === null || value === undefined) continue;
    const fieldSchema = fieldSchemaMap.get(fieldCode);
    if (fieldSchema && resolveFieldType(fieldSchema.type) === 'subtable' && Array.isArray(value)) {
      extractSubtableRows(base, fieldCode, fieldSchema, value);
      continue;
    }
    pushFieldValue({ ...base, fieldCode, subtableCode: null, rowId: null }, fieldSchema, value);
  }

  const bodyText = bodyToSearchText(record.body);
  if (bodyText.length > 0) searchParts.push(bodyText);

  const comments = extractCommentRows(record.recordId, record.comments, stats);
  const history = extractHistoryRows(record.recordId, record.history, stats);
  searchParts.push(...collectAnnotationSearchParts(comments, history));

  const hasBody = record.body !== null && record.body !== undefined;
  return {
    meta: {
      recordId: record.recordId,
      revision: record.revision ?? null,
      createdAt: normalizeRecordTimestamp(record.createdAt, stats),
      updatedAt: normalizeRecordTimestamp(record.updatedAt, stats),
      creatorId: record.creator?.id ?? null,
      creatorName: record.creator?.name ?? null,
      modifierId: record.modifier?.id ?? null,
      modifierName: record.modifier?.name ?? null,
      fieldsJson: JSON.stringify(record.fields),
      bodyFormat: hasBody ? resolveBodyFormat(record.body?.format) : null,
      body: hasBody && typeof record.body?.content === 'string' ? record.body.content : null,
      sourceRawJson: record.sourceRaw !== undefined ? JSON.stringify(record.sourceRaw) : null,
    },
    fieldValues,
    comments,
    history,
    searchText: searchParts.join(' '),
    invalidTemporalValueCount: stats.invalidTemporalValueCount,
  };
};
