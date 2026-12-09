import type {
  CanonicalEntity,
  CanonicalFieldType,
  CanonicalFieldValue,
  CanonicalFileRef,
  CanonicalRecordInput,
  CanonicalSubtableRow,
  NormalizedField,
  NormalizedSubtableField,
} from '../archive-format';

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
  searchText: string;
};

const DATE_FIELD_TYPES = new Set<CanonicalFieldType>([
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

const stripHtmlForSearch = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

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

const pushEntityRow = (params: {
  rows: ExtractedFieldValueRow[];
  searchParts: string[];
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  valueType: CanonicalFieldType;
  entity: CanonicalEntity;
}): void => {
  const { rows, searchParts, recordId, fieldCode, subtableCode, rowId, valueType, entity } = params;
  const id = toNullableString(entity.id);
  const code = toNullableString(entity.code);
  const name = toNullableString(entity.name);
  const primary = id ?? code ?? name;
  if (!primary) return;

  rows.push({
    recordId,
    fieldCode,
    subtableCode,
    rowId,
    valueType,
    textValue: primary,
    numValue: null,
    dateValue: null,
    rawValueJson: JSON.stringify(entity),
  });
  if (name) searchParts.push(name);
  if (code && code !== name) searchParts.push(code);
  if (id && id !== name && id !== code) searchParts.push(id);
};

const pushFieldValue = (params: {
  rows: ExtractedFieldValueRow[];
  searchParts: string[];
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  fieldSchema: NormalizedSubtableField | undefined;
  value: CanonicalFieldValue;
}): void => {
  const { rows, searchParts, recordId, fieldCode, subtableCode, rowId, fieldSchema, value } =
    params;

  if (value === null || value === undefined) {
    return;
  }

  const valueType: CanonicalFieldType = fieldSchema?.type ?? inferFallbackFieldType(value);
  const optionLabelByValue = new Map<string, string>();
  if (fieldSchema?.options) {
    for (const opt of fieldSchema.options) {
      optionLabelByValue.set(opt.value, opt.label);
    }
  }

  if (valueType === 'boolean' && typeof value === 'boolean') {
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType,
      textValue: value ? 'true' : 'false',
      numValue: value ? 1 : 0,
      dateValue: null,
      rawValueJson: null,
    });
    return;
  }

  if (ENTITY_FIELD_TYPES.has(valueType)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (!isRecordObject(item)) continue;
        pushEntityRow({
          rows,
          searchParts,
          recordId,
          fieldCode,
          subtableCode,
          rowId,
          valueType,
          entity: item as CanonicalEntity,
        });
      }
      return;
    }
    if (isRecordObject(value)) {
      pushEntityRow({
        rows,
        searchParts,
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType,
        entity: value as CanonicalEntity,
      });
      return;
    }
  }

  if (valueType === 'file' && Array.isArray(value)) {
    for (const item of value) {
      if (!isRecordObject(item)) continue;
      const file = item as CanonicalFileRef;
      const name = toNullableString(file.name);
      rows.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType,
        textValue: name,
        numValue: parseFiniteNumber(file.sizeBytes),
        dateValue: null,
        rawValueJson: JSON.stringify(item),
      });
      if (name) searchParts.push(name);
    }
    return;
  }

  if ((valueType === 'multi_select' || valueType === 'reference') && Array.isArray(value)) {
    for (const item of value) {
      const str =
        typeof item === 'string'
          ? item
          : typeof item === 'number' && Number.isFinite(item)
            ? String(item)
            : '';
      if (str.length === 0) continue;
      rows.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType,
        textValue: str,
        numValue: valueType === 'reference' ? parseFiniteNumber(str) : null,
        dateValue: null,
        rawValueJson: null,
      });
      searchParts.push(str);
      const label = optionLabelByValue.get(str);
      if (label && label !== str) {
        searchParts.push(label);
      }
    }
    return;
  }

  if (typeof value === 'string') {
    if (value.length === 0) return;
    const numValue = valueType === 'number' ? parseFiniteNumber(value) : null;
    const dateValue = DATE_FIELD_TYPES.has(valueType) ? value : null;
    const textValue = valueType === 'rich_text' ? stripHtmlForSearch(value) : value;
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType,
      textValue,
      numValue,
      dateValue,
      rawValueJson: valueType === 'rich_text' ? JSON.stringify(value) : null,
    });
    if (textValue.length > 0) {
      searchParts.push(textValue);
      const label = optionLabelByValue.get(value);
      if (label && label !== textValue) {
        searchParts.push(label);
      }
    }
    return;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return;
    const textValue = String(value);
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType,
      textValue,
      numValue: value,
      dateValue: null,
      rawValueJson: null,
    });
    searchParts.push(textValue);
    return;
  }

  if (typeof value === 'boolean') {
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType: 'boolean',
      textValue: value ? 'true' : 'false',
      numValue: value ? 1 : 0,
      dateValue: null,
      rawValueJson: null,
    });
    return;
  }

  rows.push({
    recordId,
    fieldCode,
    subtableCode,
    rowId,
    valueType,
    textValue: null,
    numValue: null,
    dateValue: null,
    rawValueJson: JSON.stringify(value),
  });
};

export const extractRecordForSqlite = (
  record: CanonicalRecordInput,
  schemaFields: readonly NormalizedField[]
): ExtractedRecordBundle => {
  const fieldSchemaMap = new Map<string, NormalizedField>();
  for (const field of schemaFields) {
    fieldSchemaMap.set(field.code, field);
  }

  const fieldValues: ExtractedFieldValueRow[] = [];
  const searchParts: string[] = [record.recordId];

  if (record.creator?.name) searchParts.push(record.creator.name);
  if (record.modifier?.name && record.modifier.name !== record.creator?.name) {
    searchParts.push(record.modifier.name);
  }

  for (const [fieldCode, value] of Object.entries(record.fields)) {
    if (value === null || value === undefined) continue;
    const fieldSchema = fieldSchemaMap.get(fieldCode);

    if (fieldSchema?.type === 'subtable' && Array.isArray(value)) {
      const subSchemaMap = new Map<string, NormalizedSubtableField>();
      for (const sf of fieldSchema.subtableFields ?? []) {
        subSchemaMap.set(sf.code, sf);
      }

      for (let rowIndex = 0; rowIndex < value.length; rowIndex++) {
        const subRow = value[rowIndex] as CanonicalSubtableRow | undefined;
        if (!subRow || !isRecordObject(subRow) || !isRecordObject(subRow.fields)) continue;
        const rowId =
          typeof subRow.rowId === 'string' && subRow.rowId.length > 0
            ? subRow.rowId
            : String(rowIndex + 1);

        for (const [subFieldCode, subVal] of Object.entries(subRow.fields)) {
          if (subVal === null || subVal === undefined) continue;
          pushFieldValue({
            rows: fieldValues,
            searchParts,
            recordId: record.recordId,
            fieldCode: subFieldCode,
            subtableCode: fieldCode,
            rowId,
            fieldSchema: subSchemaMap.get(subFieldCode),
            value: subVal,
          });
        }
      }
      continue;
    }

    pushFieldValue({
      rows: fieldValues,
      searchParts,
      recordId: record.recordId,
      fieldCode,
      subtableCode: null,
      rowId: null,
      fieldSchema,
      value,
    });
  }

  return {
    meta: {
      recordId: record.recordId,
      revision: record.revision ?? null,
      createdAt: record.createdAt ?? null,
      updatedAt: record.updatedAt ?? null,
      creatorId: record.creator?.id ?? null,
      creatorName: record.creator?.name ?? null,
      modifierId: record.modifier?.id ?? null,
      modifierName: record.modifier?.name ?? null,
      fieldsJson: JSON.stringify(record.fields),
      sourceRawJson: record.sourceRaw !== undefined ? JSON.stringify(record.sourceRaw) : null,
    },
    fieldValues,
    searchText: searchParts.join(' '),
  };
};

export type DiscoveredAttachmentRef = {
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  sourceFileId: string;
  originalName: string;
  mimeType: string | null;
  sizeBytes: number | null;
};

export const collectAttachmentRefsFromRecords = (
  records: readonly CanonicalRecordInput[],
  schemaFields: readonly NormalizedField[]
): DiscoveredAttachmentRef[] => {
  const fileFieldCodes = new Set<string>();
  const subtableFileFields = new Map<string, Set<string>>();

  for (const field of schemaFields) {
    if (field.type === 'file') {
      fileFieldCodes.add(field.code);
    } else if (field.type === 'subtable' && field.subtableFields) {
      const subFiles = new Set<string>();
      for (const sf of field.subtableFields) {
        if (sf.type === 'file') {
          subFiles.add(sf.code);
        }
      }
      if (subFiles.size > 0) {
        subtableFileFields.set(field.code, subFiles);
      }
    }
  }

  const refs: DiscoveredAttachmentRef[] = [];

  const pushFiles = (
    items: unknown[],
    recordId: string,
    fieldCode: string,
    subtableCode: string | null,
    rowId: string | null
  ) => {
    for (const item of items) {
      if (!isRecordObject(item)) continue;
      const file = item as CanonicalFileRef;
      const sourceFileId = toNullableString(file.sourceFileId);
      if (!sourceFileId) continue;
      refs.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        sourceFileId,
        originalName: toNullableString(file.name) ?? 'file',
        mimeType: toNullableString(file.mimeType),
        sizeBytes: parseFiniteNumber(file.sizeBytes),
      });
    }
  };

  for (const record of records) {
    for (const [fieldCode, value] of Object.entries(record.fields)) {
      if (fileFieldCodes.has(fieldCode) && Array.isArray(value)) {
        pushFiles(value, record.recordId, fieldCode, null, null);
      } else if (subtableFileFields.has(fieldCode) && Array.isArray(value)) {
        const subFiles = subtableFileFields.get(fieldCode)!;
        for (let rowIndex = 0; rowIndex < value.length; rowIndex++) {
          const subRow = value[rowIndex] as CanonicalSubtableRow | undefined;
          if (!subRow || !isRecordObject(subRow) || !isRecordObject(subRow.fields)) continue;
          const rowId =
            typeof subRow.rowId === 'string' && subRow.rowId.length > 0
              ? subRow.rowId
              : String(rowIndex + 1);
          for (const [subFieldCode, subVal] of Object.entries(subRow.fields)) {
            if (subFiles.has(subFieldCode) && Array.isArray(subVal)) {
              pushFiles(subVal, record.recordId, subFieldCode, fieldCode, rowId);
            }
          }
        }
      }
    }
  }

  return refs;
};
