import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type {
  SheetSplitDateUnit,
  SheetSplitMultiValueMode,
  SheetSplitSortOrder,
} from '@/schema/plugin-config';
import { DEFAULT_SHEET_SPLIT_EMPTY_LABEL } from './plugin-config';

const UNSPLITTABLE_FIELD_TYPES = new Set<string>([
  'SUBTABLE',
  'FILE',
  'GROUP',
  'REFERENCE_TABLE',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
]);

const DATE_FIELD_TYPES = new Set<string>(['DATE', 'DATETIME', 'CREATED_TIME', 'UPDATED_TIME']);

const MULTI_VALUE_FIELD_TYPES = new Set<string>([
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'STATUS_ASSIGNEE',
  'CHECK_BOX',
  'MULTI_SELECT',
  'CATEGORY',
]);

const MAX_EXCEL_SHEET_NAME_LENGTH = 31;
const EMPTY_GROUP_KEY = 'empty:';
const RESERVED_EXCEL_SHEET_NAMES = new Set<string>(['history', '履歴']);

/**
 * UTF-16 コード単位長が maxLength 以下になるよう切り詰めます。
 * サロゲートペア（絵文字や拡張漢字など）の途中で切断され孤立サロゲートが残らないよう調整します。
 */
function truncateUtf16Safe(value: string, maxLength: number): string {
  if (maxLength <= 0) {
    return '';
  }
  if (value.length <= maxLength) {
    return value;
  }
  let end = maxLength;
  const lastCode = value.charCodeAt(end - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1;
  }
  return value.slice(0, end);
}

export type SplitEntry = {
  key: string;
  label: string;
  isEmpty: boolean;
};

export type SheetRecordGroup = {
  key: string;
  label: string;
  isEmpty: boolean;
  records: kintoneAPI.RecordData[];
};

export type GroupRecordsOptions = {
  fieldCode: string;
  property?: kintoneAPI.FieldProperty;
  dateUnit: SheetSplitDateUnit;
  multiValueMode: SheetSplitMultiValueMode;
  sortOrder: SheetSplitSortOrder;
  emptyLabel: string;
};

/**
 * シート分割のキーとして利用可能なフィールドプロパティかどうかを判定します。
 */
export function isSplittableFieldProperty(property: kintoneAPI.FieldProperty): boolean {
  if (UNSPLITTABLE_FIELD_TYPES.has(property.type)) {
    return false;
  }
  if ('enabled' in property && property.enabled === false) {
    return false;
  }
  return true;
}

/**
 * 日付・日時系（年月別・年別・日別でのグルーピング対象）フィールドかどうかを判定します。
 */
export function isDateSplitFieldProperty(
  property: kintoneAPI.FieldProperty | null | undefined
): boolean {
  if (!property) {
    return false;
  }
  if (DATE_FIELD_TYPES.has(property.type)) {
    return true;
  }
  if (property.type === 'CALC') {
    return property.format === 'DATE' || property.format === 'DATETIME';
  }
  return false;
}

/**
 * 1レコードに複数の値を持ち得るフィールドかどうかを判定します。
 */
export function isMultiValueSplitFieldProperty(
  property: kintoneAPI.FieldProperty | null | undefined
): boolean {
  if (!property) {
    return false;
  }
  return MULTI_VALUE_FIELD_TYPES.has(property.type);
}

/**
 * 日付・日時文字列を指定単位（年別 / 年月別 / 日別）のシート名ラベルに変換します。
 * - DATE (`YYYY-MM-DD`) はタイムゾーンずれを避けるため文字列から直接抽出します。
 * - DATETIME / CREATED_TIME / UPDATED_TIME (ISO 8601 UTC) はローカルタイムゾーンで解釈します。
 */
export function formatSplitDateValue(
  rawValue: string,
  kind: 'DATE' | 'DATETIME',
  dateUnit: SheetSplitDateUnit
): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (kind === 'DATE' || dateOnlyMatch) {
    const match = dateOnlyMatch ?? /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (!match) {
      return trimmed;
    }
    const [, year, month, day] = match;
    if (!year || !month || !day) {
      return trimmed;
    }
    if (dateUnit === 'year') {
      return year;
    }
    if (dateUnit === 'date') {
      return `${year}-${month}-${day}`;
    }
    return `${year}-${month}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  const year = String(parsed.getFullYear());
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');

  if (dateUnit === 'year') {
    return year;
  }
  if (dateUnit === 'date') {
    return `${year}-${month}-${day}`;
  }
  return `${year}-${month}`;
}

const EMPTY_ENTRY: SplitEntry = {
  key: EMPTY_GROUP_KEY,
  label: '',
  isEmpty: true,
};

/**
 * 1レコードの指定フィールドから、振り分け先のグループエントリーを抽出します。
 */
export function extractSplitEntries(
  field: kintoneAPI.Field | undefined,
  property: kintoneAPI.FieldProperty | undefined,
  options: {
    dateUnit: SheetSplitDateUnit;
    multiValueMode: SheetSplitMultiValueMode;
  }
): SplitEntry[] {
  if (!field) {
    return [EMPTY_ENTRY];
  }

  switch (field.type) {
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'STATUS_ASSIGNEE': {
      const entities = Array.isArray(field.value) ? field.value : [];
      const normalized = entities
        .map((entity) => {
          const code = (entity.code ?? '').trim();
          const name = (entity.name ?? '').trim();
          const label = name || code;
          const id = code || name;
          return id ? { id, label } : null;
        })
        .filter((item): item is { id: string; label: string } => item !== null);

      if (normalized.length === 0) {
        return [EMPTY_ENTRY];
      }

      if (options.multiValueMode === 'join') {
        const key = `v:${normalized.map((item) => item.id).join('\0')}`;
        const label = normalized.map((item) => item.label).join(', ');
        return [{ key, label, isEmpty: false }];
      }

      const seen = new Set<string>();
      const entries: SplitEntry[] = [];
      for (const item of normalized) {
        const key = `v:${item.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          entries.push({ key, label: item.label, isEmpty: false });
        }
      }
      return entries;
    }

    case 'CREATOR':
    case 'MODIFIER': {
      const entity = field.value;
      if (!entity) {
        return [EMPTY_ENTRY];
      }
      const code = (entity.code ?? '').trim();
      const name = (entity.name ?? '').trim();
      const id = code || name;
      const label = name || code;
      if (!id) {
        return [EMPTY_ENTRY];
      }
      return [{ key: `v:${id}`, label, isEmpty: false }];
    }

    case 'CHECK_BOX':
    case 'MULTI_SELECT':
    case 'CATEGORY': {
      const rawValues = Array.isArray(field.value) ? field.value : [];
      const values = rawValues.map((v) => String(v).trim()).filter(Boolean);
      if (values.length === 0) {
        return [EMPTY_ENTRY];
      }

      if (options.multiValueMode === 'join') {
        const key = `v:${values.join('\0')}`;
        return [{ key, label: values.join(', '), isEmpty: false }];
      }

      const seen = new Set<string>();
      const entries: SplitEntry[] = [];
      for (const value of values) {
        const key = `v:${value}`;
        if (!seen.has(key)) {
          seen.add(key);
          entries.push({ key, label: value, isEmpty: false });
        }
      }
      return entries;
    }

    case 'DATE': {
      const formatted = formatSplitDateValue(field.value ?? '', 'DATE', options.dateUnit);
      if (!formatted) {
        return [EMPTY_ENTRY];
      }
      return [{ key: `v:${formatted}`, label: formatted, isEmpty: false }];
    }

    case 'DATETIME':
    case 'CREATED_TIME':
    case 'UPDATED_TIME': {
      const formatted = formatSplitDateValue(field.value ?? '', 'DATETIME', options.dateUnit);
      if (!formatted) {
        return [EMPTY_ENTRY];
      }
      return [{ key: `v:${formatted}`, label: formatted, isEmpty: false }];
    }

    case 'CALC': {
      const raw = field.value == null ? '' : String(field.value).trim();
      if (!raw) {
        return [EMPTY_ENTRY];
      }
      if (property?.type === 'CALC' && property.format === 'DATE') {
        const formatted = formatSplitDateValue(raw, 'DATE', options.dateUnit);
        if (!formatted) {
          return [EMPTY_ENTRY];
        }
        return [{ key: `v:${formatted}`, label: formatted, isEmpty: false }];
      }
      if (property?.type === 'CALC' && property.format === 'DATETIME') {
        const formatted = formatSplitDateValue(raw, 'DATETIME', options.dateUnit);
        if (!formatted) {
          return [EMPTY_ENTRY];
        }
        return [{ key: `v:${formatted}`, label: formatted, isEmpty: false }];
      }
      return [{ key: `v:${raw}`, label: raw, isEmpty: false }];
    }

    case 'SUBTABLE':
    case 'FILE':
      return [EMPTY_ENTRY];

    default: {
      const raw = (field as { value?: unknown }).value;
      if (raw == null) {
        return [EMPTY_ENTRY];
      }
      const text = String(raw).trim();
      if (!text) {
        return [EMPTY_ENTRY];
      }
      return [{ key: `v:${text}`, label: text, isEmpty: false }];
    }
  }
}

/**
 * レコード配列を指定フィールドの値ごとにグループ化し、設定された並び順で返します。
 */
export function groupRecordsForSheets(
  records: kintoneAPI.RecordData[],
  options: GroupRecordsOptions
): SheetRecordGroup[] {
  const emptyDisplayLabel = options.emptyLabel.trim() || DEFAULT_SHEET_SPLIT_EMPTY_LABEL;
  const groupMap = new Map<string, SheetRecordGroup>();

  for (const record of records) {
    const field = record[options.fieldCode];
    const entries = extractSplitEntries(field, options.property, {
      dateUnit: options.dateUnit,
      multiValueMode: options.multiValueMode,
    });

    for (const entry of entries) {
      let group = groupMap.get(entry.key);
      if (!group) {
        group = {
          key: entry.key,
          label: entry.isEmpty ? emptyDisplayLabel : entry.label,
          isEmpty: entry.isEmpty,
          records: [],
        };
        groupMap.set(entry.key, group);
      }
      group.records.push(record);
    }
  }

  const groups = Array.from(groupMap.values());

  if (options.sortOrder === 'appearance') {
    return groups;
  }

  const direction = options.sortOrder === 'desc' ? -1 : 1;

  return groups.sort((a, b) => {
    if (a.isEmpty !== b.isEmpty) {
      return a.isEmpty ? 1 : -1;
    }
    const labelDiff = a.label.localeCompare(b.label, 'ja', { numeric: true });
    if (labelDiff !== 0) {
      return labelDiff * direction;
    }
    return a.key.localeCompare(b.key, 'ja', { numeric: true }) * direction;
  });
}

/**
 * Excel のシート名制限に準拠した安全なシート名に整形します。
 * - 禁止文字 (`\ / : * ? [ ]`) を `_` に置換
 * - 改行・タブを空白に置換
 * - 先頭・末尾の空白およびシングルクォート (`'`) を除去
 * - サロゲートペアを壊さずに最大 31 文字に切り詰め
 * - Excel 予約名 (`History` / `履歴`) の場合は末尾に `_` を付与
 */
export function sanitizeSheetName(raw: string, fallback = 'Sheet'): string {
  const clean = (value: string): string => {
    const normalized = value
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[\\/:*?[\]]/g, '_')
      .replace(/^[\s']+|[\s']+$/g, '');
    const truncated = truncateUtf16Safe(normalized, MAX_EXCEL_SHEET_NAME_LENGTH);
    const trimmed = truncated.replace(/[\s']+$/g, '');
    if (trimmed && RESERVED_EXCEL_SHEET_NAMES.has(trimmed.toLowerCase())) {
      return `${trimmed}_`;
    }
    return trimmed;
  };

  const result = clean(raw);
  if (result) {
    return result;
  }

  return clean(fallback) || 'Sheet';
}

/**
 * 既存シート名と大文字・小文字を区別せず重複しない Excel シート名を割り当てます。
 * 重複する場合は `_2`, `_3`, ... を末尾に付与し、31 文字以内に収めます。
 */
export function allocateUniqueSheetName(
  rawName: string,
  usedLowerNames: Set<string>,
  fallback = 'Sheet'
): string {
  const base = sanitizeSheetName(rawName, fallback);
  const baseLower = base.toLowerCase();

  if (!usedLowerNames.has(baseLower)) {
    usedLowerNames.add(baseLower);
    return base;
  }

  for (let index = 2; index <= 65535; index++) {
    const suffix = `_${index}`;
    const maxBaseLength = MAX_EXCEL_SHEET_NAME_LENGTH - suffix.length;
    const prefix =
      truncateUtf16Safe(base, maxBaseLength).replace(/[\s']+$/g, '') ||
      truncateUtf16Safe('Sheet', maxBaseLength);
    const candidate = `${prefix}${suffix}`;
    const candidateLower = candidate.toLowerCase();
    if (!usedLowerNames.has(candidateLower)) {
      usedLowerNames.add(candidateLower);
      return candidate;
    }
  }

  throw new Error(`Could not allocate a unique sheet name for "${rawName}"`);
}
