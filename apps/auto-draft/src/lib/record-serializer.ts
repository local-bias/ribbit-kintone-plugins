import { hashString } from '@repo/idb-cache';
import type { DraftFieldEntry, DraftSubtableRow } from '@/schema/draft-envelope';
import type { PluginCondition } from '@/schema/plugin-config';

/**
 * kintone の setCurrentRecord で安全に保存・復元できるフィールド型。
 * システムフィールド（RECORD_NUMBER, CREATOR 等）・CALC・REFERENCE_TABLE・FILE は除外する。
 */
export const RESTORABLE_FIELD_TYPES = new Set<string>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
  'DROP_DOWN',
  'DATE',
  'TIME',
  'DATETIME',
  'LINK',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'SUBTABLE',
]);

/** サブテーブル内のセルとして保存・復元できるフィールド型 */
export const RESTORABLE_SUBTABLE_CELL_TYPES = new Set<string>(
  Array.from(RESTORABLE_FIELD_TYPES).filter((type) => type !== 'SUBTABLE')
);

export type RawKintoneField = {
  type: string;
  value: unknown;
  disabled?: boolean;
  lookup?: boolean | 'CLEAR';
  error?: string | null;
};

export type RawKintoneRecord = Record<string, RawKintoneField>;

type RawSubtableRow = {
  id?: string;
  value: Record<string, RawKintoneField>;
};

export const shouldIncludeField = (
  fieldCode: string,
  condition: Pick<PluginCondition, 'fieldScopeMode' | 'targetFieldCodes'>
): boolean => {
  const configuredSet = new Set(
    condition.targetFieldCodes.map((code) => code.trim()).filter((code) => code.length > 0)
  );
  if (condition.fieldScopeMode === 'include') {
    return configuredSet.has(fieldCode);
  }
  return !configuredSet.has(fieldCode);
};

const deepCloneJsonValue = <T>(value: T): T => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepCloneJsonValue(item)) as unknown as T;
  }
  const cloned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    cloned[k] = deepCloneJsonValue(v);
  }
  return cloned as T;
};

/**
 * キー順序に依存しない決定論的な JSON 文字列を生成する。
 */
export const stableStringify = (value: unknown): string => {
  if (value === null || value === undefined) {
    return JSON.stringify(value ?? null);
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  const entries = keys.map(
    (key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`
  );
  return `{${entries.join(',')}}`;
};

const extractSubtableRows = (
  rows: unknown
): { rows: DraftSubtableRow[]; hasFileField: boolean } => {
  if (!Array.isArray(rows)) {
    return { rows: [], hasFileField: false };
  }

  let hasFileField = false;
  const extractedRows: DraftSubtableRow[] = [];

  for (const rawRow of rows) {
    if (!rawRow || typeof rawRow !== 'object') {
      continue;
    }
    const row = rawRow as RawSubtableRow;
    if (!row.value || typeof row.value !== 'object') {
      continue;
    }

    const rowValue: Record<string, DraftFieldEntry> = {};
    for (const [cellCode, cell] of Object.entries(row.value)) {
      if (!cell || typeof cell !== 'object' || typeof cell.type !== 'string') {
        continue;
      }
      if (cell.type === 'FILE') {
        hasFileField = true;
        continue;
      }
      if (!RESTORABLE_SUBTABLE_CELL_TYPES.has(cell.type) || cell.disabled === true) {
        continue;
      }
      rowValue[cellCode] = {
        type: cell.type,
        value: deepCloneJsonValue(cell.value),
      };
    }

    extractedRows.push({
      ...(typeof row.id === 'string' && row.id.length > 0 ? { id: row.id } : {}),
      value: rowValue,
    });
  }

  return { rows: extractedRows, hasFileField };
};

export type ExtractDraftFieldsResult = {
  fields: Record<string, DraftFieldEntry>;
  hasFileField: boolean;
};

/**
 * kintone のレコードから下書き保存対象のフィールドだけを抽出する。
 */
export const extractDraftFields = (
  record: RawKintoneRecord,
  condition: Pick<PluginCondition, 'fieldScopeMode' | 'targetFieldCodes'>
): ExtractDraftFieldsResult => {
  const fields: Record<string, DraftFieldEntry> = {};
  let hasFileField = false;

  for (const [fieldCode, field] of Object.entries(record)) {
    if (!field || typeof field !== 'object' || typeof field.type !== 'string') {
      continue;
    }
    if (field.type === 'FILE') {
      hasFileField = true;
      continue;
    }
    if (!RESTORABLE_FIELD_TYPES.has(field.type)) {
      continue;
    }
    if (!shouldIncludeField(fieldCode, condition)) {
      continue;
    }
    if (field.disabled === true) {
      continue;
    }

    if (field.type === 'SUBTABLE') {
      const subtable = extractSubtableRows(field.value);
      if (subtable.hasFileField) {
        hasFileField = true;
      }
      fields[fieldCode] = {
        type: 'SUBTABLE',
        value: subtable.rows,
      };
      continue;
    }

    fields[fieldCode] = {
      type: field.type,
      value: deepCloneJsonValue(field.value),
    };
  }

  return { fields, hasFileField };
};

/**
 * 抽出したフィールドマップから決定論的なハッシュを計算する。
 */
export const computeFieldsHash = (fields: Record<string, DraftFieldEntry>): string =>
  hashString(stableStringify(fields));

/**
 * 初期状態から変化したフィールドコード一覧を返す。
 */
export const computeChangedFieldCodes = (
  initialFields: Record<string, DraftFieldEntry>,
  currentFields: Record<string, DraftFieldEntry>
): string[] => {
  const allCodes = new Set([...Object.keys(initialFields), ...Object.keys(currentFields)]);
  const changed: string[] = [];

  for (const code of allCodes) {
    const initialEntry = initialFields[code];
    const currentEntry = currentFields[code];
    if (stableStringify(initialEntry) !== stableStringify(currentEntry)) {
      changed.push(code);
    }
  }

  return changed.sort();
};

const stripHtmlTags = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const formatEntityList = (value: unknown): string => {
  if (!Array.isArray(value)) {
    return '';
  }
  return value
    .map((item) => {
      if (item && typeof item === 'object') {
        const entity = item as { name?: unknown; code?: unknown };
        if (typeof entity.name === 'string' && entity.name.length > 0) {
          return entity.name;
        }
        if (typeof entity.code === 'string' && entity.code.length > 0) {
          return entity.code;
        }
      }
      return '';
    })
    .filter((text) => text.length > 0)
    .join(', ');
};

/**
 * プレビュー用にフィールド値を短いプレーンテキストへ整形する。
 */
export const formatFieldValuePreview = (type: string, value: unknown, maxLength = 60): string => {
  let rawText = '';

  if (value === null || value === undefined) {
    rawText = '';
  } else if (type === 'RICH_TEXT' && typeof value === 'string') {
    rawText = stripHtmlTags(value);
  } else if (type === 'CHECK_BOX' || type === 'MULTI_SELECT') {
    rawText = Array.isArray(value) ? value.map(String).join(', ') : '';
  } else if (type === 'USER_SELECT' || type === 'ORGANIZATION_SELECT' || type === 'GROUP_SELECT') {
    rawText = formatEntityList(value);
  } else if (type === 'SUBTABLE') {
    const count = Array.isArray(value) ? value.length : 0;
    rawText = `${count} 行`;
  } else if (typeof value === 'string') {
    rawText = value.replace(/\s+/g, ' ').trim();
  } else {
    rawText = String(value);
  }

  if (rawText.length <= maxLength) {
    return rawText;
  }
  return `${rawText.slice(0, Math.max(0, maxLength - 1))}…`;
};

const TITLE_PREVIEW_PRIORITY_TYPES = [
  'SINGLE_LINE_TEXT',
  'LINK',
  'DROP_DOWN',
  'RADIO_BUTTON',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
];

/**
 * 除外済みフィールドマップから下書き一覧用の短いタイトルプレビューを抽出する。
 */
export const extractTitlePreview = (
  fields: Record<string, DraftFieldEntry>,
  maxLength = 60
): string => {
  for (const preferredType of TITLE_PREVIEW_PRIORITY_TYPES) {
    for (const entry of Object.values(fields)) {
      if (entry.type !== preferredType) {
        continue;
      }
      const text = formatFieldValuePreview(entry.type, entry.value, maxLength);
      if (text.length > 0) {
        return text;
      }
    }
  }
  return '';
};

const getEmptyCellValue = (type: string): unknown => {
  switch (type) {
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'FILE':
      return [];
    case 'RADIO_BUTTON':
    case 'DROP_DOWN':
      return null;
    default:
      return '';
  }
};

const isCompatibleFieldValue = (type: string, value: unknown): boolean => {
  switch (type) {
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
      return Array.isArray(value) && value.every((item) => typeof item === 'string');
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
      return (
        Array.isArray(value) &&
        value.every(
          (item) =>
            item !== null &&
            typeof item === 'object' &&
            typeof (item as { code?: unknown }).code === 'string'
        )
      );
    case 'SUBTABLE':
      return Array.isArray(value);
    default:
      return value === null || typeof value === 'string' || typeof value === 'number';
  }
};

const restoreSubtableFieldValue = (params: {
  currentRows: unknown;
  draftRows: unknown;
  enableLookupRefresh: boolean;
  lookupFieldCodes: ReadonlySet<string>;
}): RawSubtableRow[] | null => {
  if (!Array.isArray(params.draftRows)) {
    return null;
  }

  const existingRows: RawSubtableRow[] = Array.isArray(params.currentRows)
    ? (params.currentRows.filter(
        (row): row is RawSubtableRow =>
          Boolean(row) &&
          typeof row === 'object' &&
          typeof (row as RawSubtableRow).value === 'object'
      ) as RawSubtableRow[])
    : [];

  const templateRow = existingRows[0];
  const existingById = new Map<string, RawSubtableRow>();
  for (const row of existingRows) {
    if (typeof row.id === 'string' && row.id.length > 0) {
      existingById.set(row.id, row);
    }
  }

  const restoredRows: RawSubtableRow[] = [];

  for (const rawDraftRow of params.draftRows) {
    if (!rawDraftRow || typeof rawDraftRow !== 'object') {
      continue;
    }
    const draftRow = rawDraftRow as DraftSubtableRow;
    if (!draftRow.value || typeof draftRow.value !== 'object') {
      continue;
    }

    const matchedExisting =
      typeof draftRow.id === 'string' ? existingById.get(draftRow.id) : undefined;
    const baseRow = matchedExisting ?? templateRow;

    const restoredCells: Record<string, RawKintoneField> = {};

    if (baseRow) {
      for (const [cellCode, baseCell] of Object.entries(baseRow.value)) {
        const draftCell = draftRow.value[cellCode];
        const canRestoreCell =
          draftCell &&
          baseCell.disabled !== true &&
          RESTORABLE_SUBTABLE_CELL_TYPES.has(baseCell.type) &&
          draftCell.type === baseCell.type &&
          isCompatibleFieldValue(baseCell.type, draftCell.value);

        if (canRestoreCell) {
          const nextCell: RawKintoneField = {
            type: baseCell.type,
            value: deepCloneJsonValue(draftCell.value),
          };
          if (
            params.enableLookupRefresh &&
            params.lookupFieldCodes.has(cellCode) &&
            typeof nextCell.value === 'string' &&
            nextCell.value.length > 0
          ) {
            nextCell.lookup = true;
          }
          restoredCells[cellCode] = nextCell;
        } else if (matchedExisting) {
          // 既存行の編集不可・対象外セルは元の値を維持する
          restoredCells[cellCode] = {
            type: baseCell.type,
            value: deepCloneJsonValue(baseCell.value),
            ...(baseCell.disabled !== undefined ? { disabled: baseCell.disabled } : {}),
          };
        } else {
          // 新規行でドラフトに存在しないセルは構造を保つ。
          // RADIO_BUTTON は null を許容しないためテンプレート行の既定値を引き継ぐ。
          restoredCells[cellCode] = {
            type: baseCell.type,
            value:
              baseCell.type === 'RADIO_BUTTON'
                ? deepCloneJsonValue(baseCell.value)
                : getEmptyCellValue(baseCell.type),
            ...(baseCell.disabled !== undefined ? { disabled: baseCell.disabled } : {}),
          };
        }
      }
    } else {
      // 画面側のサブテーブルが 0 行のときはドラフトのセル定義から復元する
      for (const [cellCode, draftCell] of Object.entries(draftRow.value)) {
        if (
          !RESTORABLE_SUBTABLE_CELL_TYPES.has(draftCell.type) ||
          !isCompatibleFieldValue(draftCell.type, draftCell.value)
        ) {
          continue;
        }
        const nextCell: RawKintoneField = {
          type: draftCell.type,
          value: deepCloneJsonValue(draftCell.value),
        };
        if (
          params.enableLookupRefresh &&
          params.lookupFieldCodes.has(cellCode) &&
          typeof nextCell.value === 'string' &&
          nextCell.value.length > 0
        ) {
          nextCell.lookup = true;
        }
        restoredCells[cellCode] = nextCell;
      }
    }

    restoredRows.push({
      // 既存レコードの現存行 ID のみ引き継ぐ（削除済み行 ID を送らない）
      ...(matchedExisting?.id ? { id: matchedExisting.id } : {}),
      value: restoredCells,
    });
  }

  return restoredRows;
};

export type ApplyDraftResult = {
  record: RawKintoneRecord;
  appliedFieldCodes: string[];
  skippedFieldCodes: string[];
  hasFileFieldsInRecord: boolean;
};

/**
 * 現在の kintone レコードに下書きフィールドを安全にマージして返す（元のオブジェクトは変更しない）。
 */
export const applyDraftToRecord = (params: {
  currentRecord: RawKintoneRecord;
  draftFields: Record<string, DraftFieldEntry>;
  condition: Pick<PluginCondition, 'fieldScopeMode' | 'targetFieldCodes' | 'enableLookupRefresh'>;
  lookupFieldCodes?: ReadonlySet<string>;
}): ApplyDraftResult => {
  const { currentRecord, draftFields, condition, lookupFieldCodes = new Set<string>() } = params;
  const nextRecord = deepCloneJsonValue(currentRecord);
  const appliedFieldCodes: string[] = [];
  const skippedFieldCodes: string[] = [];

  let hasFileFieldsInRecord = false;
  for (const field of Object.values(nextRecord)) {
    if (field?.type === 'FILE') {
      hasFileFieldsInRecord = true;
    } else if (field?.type === 'SUBTABLE' && Array.isArray(field.value)) {
      for (const row of field.value as RawSubtableRow[]) {
        if (row?.value && Object.values(row.value).some((cell) => cell?.type === 'FILE')) {
          hasFileFieldsInRecord = true;
        }
      }
    }
  }

  for (const [fieldCode, draftEntry] of Object.entries(draftFields)) {
    const currentField = nextRecord[fieldCode];
    if (
      !currentField ||
      currentField.type !== draftEntry.type ||
      !RESTORABLE_FIELD_TYPES.has(currentField.type) ||
      !shouldIncludeField(fieldCode, condition) ||
      currentField.disabled === true
    ) {
      skippedFieldCodes.push(fieldCode);
      continue;
    }

    if (currentField.type === 'SUBTABLE') {
      const restoredRows = restoreSubtableFieldValue({
        currentRows: currentField.value,
        draftRows: draftEntry.value,
        enableLookupRefresh: condition.enableLookupRefresh,
        lookupFieldCodes,
      });
      if (restoredRows === null) {
        skippedFieldCodes.push(fieldCode);
        continue;
      }
      currentField.value = restoredRows;
      appliedFieldCodes.push(fieldCode);
      continue;
    }

    if (!isCompatibleFieldValue(currentField.type, draftEntry.value)) {
      skippedFieldCodes.push(fieldCode);
      continue;
    }

    currentField.value = deepCloneJsonValue(draftEntry.value);
    if (
      condition.enableLookupRefresh &&
      lookupFieldCodes.has(fieldCode) &&
      typeof currentField.value === 'string' &&
      currentField.value.length > 0
    ) {
      currentField.lookup = true;
    }
    appliedFieldCodes.push(fieldCode);
  }

  return {
    record: nextRecord,
    appliedFieldCodes,
    skippedFieldCodes,
    hasFileFieldsInRecord,
  };
};

export type RestoreDiffItem = {
  fieldCode: string;
  label: string;
  type: string;
  currentPreview: string;
  draftPreview: string;
};

/**
 * 現在のレコードと下書きを比較し、復元で変化するフィールド一覧（プレビュー用）を返す。
 */
export const computeRestoreDiff = (params: {
  currentRecord: RawKintoneRecord;
  draftFields: Record<string, DraftFieldEntry>;
  condition: Pick<PluginCondition, 'fieldScopeMode' | 'targetFieldCodes'>;
  fieldLabels?: ReadonlyMap<string, string>;
}): RestoreDiffItem[] => {
  const { currentRecord, draftFields, condition, fieldLabels = new Map<string, string>() } = params;
  const { fields: currentExtracted } = extractDraftFields(currentRecord, condition);
  const diffs: RestoreDiffItem[] = [];

  for (const [fieldCode, draftEntry] of Object.entries(draftFields)) {
    const currentEntry = currentExtracted[fieldCode];
    if (!currentEntry || currentEntry.type !== draftEntry.type) {
      continue;
    }
    if (stableStringify(currentEntry) === stableStringify(draftEntry)) {
      continue;
    }
    diffs.push({
      fieldCode,
      label: fieldLabels.get(fieldCode) || fieldCode,
      type: draftEntry.type,
      currentPreview: formatFieldValuePreview(currentEntry.type, currentEntry.value, 80),
      draftPreview: formatFieldValuePreview(draftEntry.type, draftEntry.value, 80),
    });
  }

  return diffs;
};

/**
 * 編集レコードの $revision を文字列として安全に取得する。
 */
export const extractRecordRevision = (record: RawKintoneRecord): string | null => {
  const rev = record.$revision?.value;
  if (typeof rev === 'string' && rev.length > 0) {
    return rev;
  }
  if (typeof rev === 'number' && Number.isFinite(rev)) {
    return String(rev);
  }
  return null;
};
