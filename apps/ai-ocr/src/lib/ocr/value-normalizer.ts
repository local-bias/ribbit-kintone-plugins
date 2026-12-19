import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { PluginCondition } from '@/schema/plugin-config';
import type { OcrExtractionTarget, OcrTargetField, OcrTargetSubtable } from './field-schema';
import type { OcrRawResponse } from './prompt';

export type NormalizedFieldValue = string | string[];

export type PlannedFieldChange = {
  code: string;
  label: string;
  type: OcrTargetField['type'];
  currentValue: NormalizedFieldValue;
  extractedValue: NormalizedFieldValue;
  hasExistingValue: boolean;
  defaultSelected: boolean;
};

export type PlannedSubtableRow = Record<string, NormalizedFieldValue>;

export type PlannedSubtableChange = {
  code: string;
  label: string;
  columns: OcrTargetField[];
  allColumns: OcrTargetSubtable['allColumns'];
  currentRowCount: number;
  extractedRows: PlannedSubtableRow[];
  hasExistingRows: boolean;
  defaultSelected: boolean;
};

export type OcrApplyPlan = {
  fileName: string;
  fields: PlannedFieldChange[];
  subtables: PlannedSubtableChange[];
  notes: string;
};

const toHalfWidth = (input: string): string =>
  input.replace(/[！-～]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));

const escapeHtmlForRichText = (plain: string): string =>
  plain
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\r?\n/g, '<br>');

const isValidGregorianDate = (year: number, month: number, day: number): boolean => {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

const normalizeDate = (raw: string): string | null => {
  const s = toHalfWidth(raw).trim();
  const isoMatch = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/.exec(s);
  if (!isoMatch) return null;
  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  if (!isValidGregorianDate(year, month, day)) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const normalizeTime = (raw: string): string | null => {
  const s = toHalfWidth(raw).trim();
  const match = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(s);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const DATETIME_RE =
  /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})?$/i;

const normalizeDatetime = (raw: string): string | null => {
  const s = toHalfWidth(raw).trim();
  const match = DATETIME_RE.exec(s);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const ms = match[7] ? Number(match[7].padEnd(3, '0')) : 0;
  const tz = match[8];

  if (
    !isValidGregorianDate(year, month, day) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  const datePart = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timePart = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;

  if (tz) {
    const normalizedTz =
      tz.toUpperCase() === 'Z' ? 'Z' : tz.includes(':') ? tz : `${tz.slice(0, 3)}:${tz.slice(3)}`;
    const parsed = new Date(`${datePart}T${timePart}${normalizedTz}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  // タイムゾーン未指定の場合はローカル時刻として解釈し ISO 8601 (UTC) へ変換
  const local = new Date(year, month - 1, day, hour, minute, second, ms);
  return Number.isNaN(local.getTime()) ? null : local.toISOString();
};

const normalizeNumber = (raw: unknown): string | null => {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? String(raw) : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = toHalfWidth(raw)
    .replace(/[¥￥$€£,、\s円]/g, '')
    .replace(/^[+]/, '')
    .replace(/[−ー―]/g, '-');
  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? cleaned : null;
};

const matchOption = (candidate: string, options: string[]): string | null => {
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  const exact = options.find((opt) => opt === trimmed);
  if (exact !== undefined) return exact;
  const normalizedCandidate = toHalfWidth(trimmed).toLowerCase();
  return (
    options.find((opt) => toHalfWidth(opt.trim()).toLowerCase() === normalizedCandidate) ?? null
  );
};

/**
 * AIから返された生の値をkintoneフィールド型に合わせて安全に正規化する。
 * 変換・検証できない場合は `null` を返し、不正値によるkintoneエラーを防ぐ。
 */
export const normalizeValueForField = (
  raw: unknown,
  field: OcrTargetField
): NormalizedFieldValue | null => {
  if (raw === null || raw === undefined) return null;

  switch (field.type) {
    case 'NUMBER':
      return normalizeNumber(raw);

    case 'DATE':
      return typeof raw === 'string' ? normalizeDate(raw) : null;

    case 'TIME':
      return typeof raw === 'string' ? normalizeTime(raw) : null;

    case 'DATETIME':
      return typeof raw === 'string' ? normalizeDatetime(raw) : null;

    case 'RADIO_BUTTON':
    case 'DROP_DOWN': {
      const text = typeof raw === 'string' ? raw : typeof raw === 'number' ? String(raw) : null;
      if (text === null) return null;
      if (!field.options || field.options.length === 0) return text.trim() || null;
      return matchOption(text, field.options);
    }

    case 'CHECK_BOX':
    case 'MULTI_SELECT': {
      const items = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === 'string')
        : typeof raw === 'string'
          ? raw
              .split(/[,、\n]/)
              .map((v) => v.trim())
              .filter(Boolean)
          : [];
      const matched: string[] = [];
      const seen = new Set<string>();
      for (const item of items) {
        const resolved =
          field.options && field.options.length > 0
            ? matchOption(item, field.options)
            : item.trim();
        if (resolved && !seen.has(resolved)) {
          seen.add(resolved);
          matched.push(resolved);
        }
      }
      return matched.length > 0 ? matched : null;
    }

    case 'SINGLE_LINE_TEXT':
    case 'LINK': {
      const str =
        typeof raw === 'string'
          ? raw.replace(/\r?\n+/g, ' ').trim()
          : typeof raw === 'number' || typeof raw === 'boolean'
            ? String(raw)
            : '';
      return str === '' ? null : str;
    }

    case 'MULTI_LINE_TEXT': {
      const str =
        typeof raw === 'string'
          ? raw.trim()
          : typeof raw === 'number' || typeof raw === 'boolean'
            ? String(raw)
            : '';
      return str === '' ? null : str;
    }

    case 'RICH_TEXT': {
      const str =
        typeof raw === 'string'
          ? raw.trim()
          : typeof raw === 'number' || typeof raw === 'boolean'
            ? String(raw)
            : '';
      return str === '' ? null : escapeHtmlForRichText(str);
    }
  }
};

const readCurrentFieldValue = (
  record: kintoneAPI.RecordData | undefined,
  code: string,
  type: OcrTargetField['type']
): NormalizedFieldValue => {
  const field = record?.[code];
  if (!field) {
    return type === 'CHECK_BOX' || type === 'MULTI_SELECT' ? [] : '';
  }
  const value = field.value;
  if (type === 'CHECK_BOX' || type === 'MULTI_SELECT') {
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  }
  return typeof value === 'string'
    ? value
    : value === null || value === undefined
      ? ''
      : String(value);
};

const hasValue = (val: NormalizedFieldValue): boolean =>
  Array.isArray(val) ? val.length > 0 : val.trim() !== '';

const readCurrentSubtableRows = (
  record: kintoneAPI.RecordData | undefined,
  tableCode: string
): kintoneAPI.field.Subtable['value'] => {
  const field = record?.[tableCode];
  if (field?.type !== 'SUBTABLE' || !Array.isArray(field.value)) return [];
  return field.value;
};

const isSubtableRowMeaningful = (row: kintoneAPI.field.Subtable['value'][number]): boolean =>
  Object.values(row.value).some((cell) => {
    const val = cell?.value;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'string') return val.trim() !== '';
    return val !== null && val !== undefined;
  });

/**
 * OCR生出力・対象スキーマ・現在レコードから反映計画を生成する。
 */
export const buildApplyPlan = (params: {
  fileName: string;
  ocr: OcrRawResponse;
  target: OcrExtractionTarget;
  record?: kintoneAPI.RecordData;
  condition: PluginCondition;
}): OcrApplyPlan => {
  const { fileName, ocr, target, record, condition } = params;
  const fields: PlannedFieldChange[] = [];

  for (const field of target.fields) {
    if (!(field.code in ocr.fields)) continue;
    const normalized = normalizeValueForField(ocr.fields[field.code], field);
    if (normalized === null) continue;
    const currentValue = readCurrentFieldValue(record, field.code, field.type);
    const hasExisting = hasValue(currentValue);
    fields.push({
      code: field.code,
      label: field.label,
      type: field.type,
      currentValue,
      extractedValue: normalized,
      hasExistingValue: hasExisting,
      defaultSelected: condition.overwritePolicy === 'overwrite' || !hasExisting,
    });
  }

  const subtables: PlannedSubtableChange[] = [];
  for (const table of target.subtables) {
    const rawRows = ocr.subtables[table.code];
    if (!Array.isArray(rawRows) || rawRows.length === 0) continue;

    const extractedRows: PlannedSubtableRow[] = [];
    for (const rawRow of rawRows) {
      const normalizedRow: PlannedSubtableRow = {};
      let hasAnyCell = false;
      for (const col of table.columns) {
        if (!(col.code in rawRow)) continue;
        const normalized = normalizeValueForField(rawRow[col.code], col);
        if (normalized !== null) {
          normalizedRow[col.code] = normalized;
          hasAnyCell = true;
        }
      }
      if (hasAnyCell) {
        extractedRows.push(normalizedRow);
      }
    }

    if (extractedRows.length === 0) continue;
    const currentRows = readCurrentSubtableRows(record, table.code).filter(isSubtableRowMeaningful);
    const hasExistingRows = currentRows.length > 0;
    subtables.push({
      code: table.code,
      label: table.label,
      columns: table.columns,
      allColumns: table.allColumns,
      currentRowCount: currentRows.length,
      extractedRows,
      hasExistingRows,
      defaultSelected:
        condition.subtablePolicy === 'append' ||
        condition.overwritePolicy === 'overwrite' ||
        !hasExistingRows,
    });
  }

  return {
    fileName,
    fields,
    subtables,
    notes: ocr.notes?.trim() ?? '',
  };
};

const buildKintoneSubtableRows = (
  table: PlannedSubtableChange
): kintoneAPI.field.Subtable['value'] =>
  table.extractedRows.map((extractedRow) => {
    const rowValue: Record<string, kintoneAPI.Field> = {};
    for (const col of table.allColumns) {
      const value = col.code in extractedRow ? extractedRow[col.code] : col.defaultValue;
      rowValue[col.code] = {
        type: col.type,
        value,
      } as kintoneAPI.Field;
    }
    // kintone のフォーム新規行は id プロパティを持たない形式で渡す
    return {
      value: rowValue,
    } as kintoneAPI.field.Subtable['value'][number];
  });

/**
 * 作成・編集画面のフォームレコードオブジェクトへ選択済みの抽出結果を反映する。
 */
export const applyPlanToFormRecord = (params: {
  record: kintoneAPI.RecordData;
  plan: OcrApplyPlan;
  selectedFieldCodes: Set<string>;
  selectedTableCodes: Set<string>;
  condition: PluginCondition;
}): { appliedCount: number } => {
  const { record, plan, selectedFieldCodes, selectedTableCodes, condition } = params;
  let appliedCount = 0;

  for (const field of plan.fields) {
    if (!selectedFieldCodes.has(field.code)) continue;
    const targetField = record[field.code];
    if (!targetField) continue;
    targetField.value = field.extractedValue;
    appliedCount += 1;
  }

  for (const table of plan.subtables) {
    if (!selectedTableCodes.has(table.code)) continue;
    const targetField = record[table.code];
    if (targetField?.type !== 'SUBTABLE') continue;
    const nextRows = buildKintoneSubtableRows(table);
    if (condition.subtablePolicy === 'append') {
      const existingMeaningful = targetField.value.filter(isSubtableRowMeaningful);
      targetField.value = [...existingMeaningful, ...nextRows];
    } else {
      targetField.value = nextRows;
    }
    appliedCount += 1;
  }

  return { appliedCount };
};

/**
 * 詳細画面の REST API (`updateRecord`) 用の部分レコードペイロードを生成する。
 *
 * `subtablePolicy === 'append'` 時は、kintone REST API の仕様に従い
 * 既存行は `{ id }` のみを渡して変更せず保持し（CALC/ルックアップ列エラーを回避）、
 * 新規行のみ `value` 付きで末尾へ追加する。
 */
export const buildRestUpdatePayload = (params: {
  record: kintoneAPI.RecordData;
  plan: OcrApplyPlan;
  selectedFieldCodes: Set<string>;
  selectedTableCodes: Set<string>;
  condition: PluginCondition;
}): { payload: Record<string, { value: unknown }>; appliedCount: number } => {
  const { record, plan, selectedFieldCodes, selectedTableCodes, condition } = params;
  const payload: Record<string, { value: unknown }> = {};
  let appliedCount = 0;

  for (const field of plan.fields) {
    if (!selectedFieldCodes.has(field.code)) continue;
    payload[field.code] = { value: field.extractedValue };
    appliedCount += 1;
  }

  for (const table of plan.subtables) {
    if (!selectedTableCodes.has(table.code)) continue;
    const nextRows = table.extractedRows.map((extractedRow) => {
      const rowValue: Record<string, { value: unknown }> = {};
      for (const col of table.allColumns) {
        if (col.code in extractedRow) {
          rowValue[col.code] = { value: extractedRow[col.code] };
        }
      }
      return { value: rowValue };
    });

    if (condition.subtablePolicy === 'append') {
      const existingRowRefs = readCurrentSubtableRows(record, table.code)
        .filter(
          (row) => isSubtableRowMeaningful(row) && typeof row.id === 'string' && row.id !== ''
        )
        .map((row) => ({ id: row.id }));
      payload[table.code] = { value: [...existingRowRefs, ...nextRows] };
    } else {
      payload[table.code] = { value: nextRows };
    }
    appliedCount += 1;
  }

  return { payload, appliedCount };
};

export const formatFieldValueForDisplay = (
  value: NormalizedFieldValue,
  emptyLabel: string
): string => {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : emptyLabel;
  }
  return value.trim() !== '' ? value : emptyLabel;
};
