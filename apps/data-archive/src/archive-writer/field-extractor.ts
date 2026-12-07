export type RawKintoneFieldValue = {
  type: string;
  value: unknown;
};

export type RawKintoneRecord = Record<string, RawKintoneFieldValue>;

export type ExtractedRecordMeta = {
  recordId: string;
  revision: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  creatorCode: string | null;
  creatorName: string | null;
  modifierCode: string | null;
  modifierName: string | null;
  rawJson: string;
};

export type ExtractedFieldValueRow = {
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  valueType: string;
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

type EntityValue = {
  code?: unknown;
  name?: unknown;
};

type FileValue = {
  fileKey?: unknown;
  name?: unknown;
  contentType?: unknown;
  size?: unknown;
};

type SubtableRowValue = {
  id?: unknown;
  value?: Record<string, RawKintoneFieldValue>;
};

const DATE_FIELD_TYPES = new Set(['DATE', 'DATETIME', 'CREATED_TIME', 'UPDATED_TIME']);
const NUMBER_FIELD_TYPES = new Set(['NUMBER', 'CALC']);
const ENTITY_SINGLE_TYPES = new Set(['CREATOR', 'MODIFIER']);
const ENTITY_ARRAY_TYPES = new Set([
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'STATUS_ASSIGNEE',
]);
const STRING_ARRAY_TYPES = new Set(['CHECK_BOX', 'MULTI_SELECT', 'CATEGORY']);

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

/**
 * 簡易HTMLタグ除去（RICH_TEXT の全文検索用テキスト生成のみに使用。原データは raw_json に保持）。
 */
const stripHtmlForSearch = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const pushFieldValue = (params: {
  rows: ExtractedFieldValueRow[];
  searchParts: string[];
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  field: RawKintoneFieldValue;
}): void => {
  const { rows, searchParts, recordId, fieldCode, subtableCode, rowId, field } = params;
  const { type, value } = field;

  if (value === null || value === undefined) {
    return;
  }

  if (ENTITY_SINGLE_TYPES.has(type) && isRecordObject(value)) {
    const entity = value as EntityValue;
    const code = toNullableString(entity.code);
    const name = toNullableString(entity.name);
    const textValue = code ?? name;
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType: type,
      textValue,
      numValue: null,
      dateValue: null,
      rawValueJson: JSON.stringify(value),
    });
    if (name) searchParts.push(name);
    if (code && code !== name) searchParts.push(code);
    return;
  }

  if (ENTITY_ARRAY_TYPES.has(type) && Array.isArray(value)) {
    for (const item of value) {
      if (!isRecordObject(item)) continue;
      const entity = item as EntityValue;
      const code = toNullableString(entity.code);
      const name = toNullableString(entity.name);
      rows.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType: type,
        textValue: code ?? name,
        numValue: null,
        dateValue: null,
        rawValueJson: JSON.stringify(item),
      });
      if (name) searchParts.push(name);
      if (code && code !== name) searchParts.push(code);
    }
    return;
  }

  if (STRING_ARRAY_TYPES.has(type) && Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== 'string' || item.length === 0) continue;
      rows.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType: type,
        textValue: item,
        numValue: null,
        dateValue: null,
        rawValueJson: null,
      });
      searchParts.push(item);
    }
    return;
  }

  if (type === 'FILE' && Array.isArray(value)) {
    for (const item of value) {
      if (!isRecordObject(item)) continue;
      const file = item as FileValue;
      const name = toNullableString(file.name);
      rows.push({
        recordId,
        fieldCode,
        subtableCode,
        rowId,
        valueType: type,
        textValue: name,
        numValue: parseFiniteNumber(file.size),
        dateValue: null,
        rawValueJson: JSON.stringify(item),
      });
      if (name) searchParts.push(name);
    }
    return;
  }

  if (typeof value === 'string') {
    if (value.length === 0) {
      return;
    }
    const numValue = NUMBER_FIELD_TYPES.has(type) ? parseFiniteNumber(value) : null;
    const dateValue = DATE_FIELD_TYPES.has(type) ? value : null;
    const textValue = type === 'RICH_TEXT' ? stripHtmlForSearch(value) : value;
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType: type,
      textValue,
      numValue,
      dateValue,
      rawValueJson: type === 'RICH_TEXT' ? JSON.stringify(value) : null,
    });
    if (textValue.length > 0) {
      searchParts.push(textValue);
    }
    return;
  }

  if (typeof value === 'number') {
    const textValue = String(value);
    rows.push({
      recordId,
      fieldCode,
      subtableCode,
      rowId,
      valueType: type,
      textValue,
      numValue: Number.isFinite(value) ? value : null,
      dateValue: null,
      rawValueJson: null,
    });
    searchParts.push(textValue);
    return;
  }

  // 未知のフィールド型も落とさず rawValueJson に保持する
  const serialized = JSON.stringify(value);
  rows.push({
    recordId,
    fieldCode,
    subtableCode,
    rowId,
    valueType: type,
    textValue: null,
    numValue: null,
    dateValue: null,
    rawValueJson: serialized,
  });
};

const findSystemField = (record: RawKintoneRecord, type: string): RawKintoneFieldValue | null => {
  for (const field of Object.values(record)) {
    if (field && field.type === type) {
      return field;
    }
  }
  return null;
};

const extractRecordId = (record: RawKintoneRecord, fallbackIndex: number): string => {
  const idField = record.$id ?? findSystemField(record, '__ID__');
  if (typeof idField?.value === 'string' && idField.value.length > 0) {
    return idField.value;
  }
  if (typeof idField?.value === 'number' && Number.isFinite(idField.value)) {
    return String(idField.value);
  }
  return `unknown-${fallbackIndex + 1}`;
};

/**
 * kintone レコード JSON から SQLite 格納用のメタ・型付き値行・FTS検索テキストを抽出する。
 */
export const extractRecordForSqlite = (
  record: RawKintoneRecord,
  fallbackIndex: number
): ExtractedRecordBundle => {
  const revField = record.$revision ?? findSystemField(record, '__REVISION__');
  const createdField = findSystemField(record, 'CREATED_TIME');
  const updatedField = findSystemField(record, 'UPDATED_TIME');
  const creatorField = findSystemField(record, 'CREATOR');
  const modifierField = findSystemField(record, 'MODIFIER');

  const recordId = extractRecordId(record, fallbackIndex);

  const revisionNum = parseFiniteNumber(revField?.value);
  const creator = isRecordObject(creatorField?.value) ? (creatorField.value as EntityValue) : null;
  const modifier = isRecordObject(modifierField?.value)
    ? (modifierField.value as EntityValue)
    : null;

  const fieldValues: ExtractedFieldValueRow[] = [];
  const searchParts: string[] = [recordId];

  for (const [fieldCode, field] of Object.entries(record)) {
    if (!field || fieldCode === '$id' || fieldCode === '$revision') {
      continue;
    }
    if (field.type === 'SUBTABLE' && Array.isArray(field.value)) {
      for (let rowIndex = 0; rowIndex < field.value.length; rowIndex++) {
        const subRow = field.value[rowIndex] as SubtableRowValue | undefined;
        if (!subRow || !isRecordObject(subRow.value)) continue;
        const rowId =
          typeof subRow.id === 'string' && subRow.id.length > 0 ? subRow.id : String(rowIndex + 1);
        for (const [subFieldCode, subField] of Object.entries(subRow.value)) {
          if (!subField) continue;
          pushFieldValue({
            rows: fieldValues,
            searchParts,
            recordId,
            fieldCode: subFieldCode,
            subtableCode: fieldCode,
            rowId,
            field: subField,
          });
        }
      }
      continue;
    }

    pushFieldValue({
      rows: fieldValues,
      searchParts,
      recordId,
      fieldCode,
      subtableCode: null,
      rowId: null,
      field,
    });
  }

  return {
    meta: {
      recordId,
      revision: revisionNum !== null ? Math.trunc(revisionNum) : null,
      createdAt: toNullableString(createdField?.value),
      updatedAt: toNullableString(updatedField?.value),
      creatorCode: toNullableString(creator?.code),
      creatorName: toNullableString(creator?.name),
      modifierCode: toNullableString(modifier?.code),
      modifierName: toNullableString(modifier?.name),
      rawJson: JSON.stringify(record),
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
  fileKey: string;
  originalName: string;
  mimeType: string | null;
  sizeBytes: number | null;
};

/**
 * レコード配列から添付ファイル参照をすべて抽出する（サブテーブル内 FILE フィールドも含む）。
 */
export const collectAttachmentRefsFromRecords = (
  records: readonly RawKintoneRecord[]
): DiscoveredAttachmentRef[] => {
  const refs: DiscoveredAttachmentRef[] = [];

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;
    const recordId = extractRecordId(record, i);

    for (const [fieldCode, field] of Object.entries(record)) {
      if (!field) continue;
      if (field.type === 'FILE' && Array.isArray(field.value)) {
        for (const item of field.value) {
          if (!isRecordObject(item)) continue;
          const file = item as FileValue;
          if (typeof file.fileKey !== 'string' || file.fileKey.length === 0) continue;
          refs.push({
            recordId,
            fieldCode,
            subtableCode: null,
            rowId: null,
            fileKey: file.fileKey,
            originalName:
              typeof file.name === 'string' && file.name.length > 0 ? file.name : 'file',
            mimeType: toNullableString(file.contentType),
            sizeBytes: parseFiniteNumber(file.size),
          });
        }
      } else if (field.type === 'SUBTABLE' && Array.isArray(field.value)) {
        for (let rowIndex = 0; rowIndex < field.value.length; rowIndex++) {
          const subRow = field.value[rowIndex] as SubtableRowValue | undefined;
          if (!subRow || !isRecordObject(subRow.value)) continue;
          const rowId =
            typeof subRow.id === 'string' && subRow.id.length > 0
              ? subRow.id
              : String(rowIndex + 1);
          for (const [subFieldCode, subField] of Object.entries(subRow.value)) {
            if (!subField || subField.type !== 'FILE' || !Array.isArray(subField.value)) continue;
            for (const item of subField.value) {
              if (!isRecordObject(item)) continue;
              const file = item as FileValue;
              if (typeof file.fileKey !== 'string' || file.fileKey.length === 0) continue;
              refs.push({
                recordId,
                fieldCode: subFieldCode,
                subtableCode: fieldCode,
                rowId,
                fileKey: file.fileKey,
                originalName:
                  typeof file.name === 'string' && file.name.length > 0 ? file.name : 'file',
                mimeType: toNullableString(file.contentType),
                sizeBytes: parseFiniteNumber(file.size),
              });
            }
          }
        }
      }
    }
  }

  return refs;
};
