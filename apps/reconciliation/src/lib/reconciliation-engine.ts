import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type {
  CompareField,
  KeyNormalization,
  NumberToleranceMode,
  PluginCondition,
} from '@/schema/plugin-config';
import { getValidCompareFields, getValidKeyMappings } from './plugin';

export type DiscrepancyStatus =
  | 'matched'
  | 'within_tolerance'
  | 'value_mismatch'
  | 'source_only'
  | 'target_only'
  | 'duplicate_key';

export type FieldDiffStatus = 'matched' | 'within_tolerance' | 'mismatch' | 'missing';

export interface FieldDiffResult {
  fieldId: string;
  label: string;
  compareType: CompareField['compareType'];
  sourceFieldCode: string;
  targetFieldCode: string;
  sourceRaw: string;
  targetRaw: string;
  sourceNumber: number | null;
  targetNumber: number | null;
  diffNumber: number | null;
  diffPercent: number | null;
  diffDays: number | null;
  status: FieldDiffStatus;
  toleranceSummary: string;
}

export interface DisplayKeyEntry {
  sourceFieldCode: string;
  targetFieldCode: string;
  label: string;
  value: string;
}

export interface RecordRef {
  id: string;
  displayValues: Record<string, string>;
  compareValues: Record<string, string>;
}

export interface ReconciliationRow {
  rowId: string;
  normalizedKey: string;
  displayKeys: DisplayKeyEntry[];
  hasEmptyKey: boolean;
  status: DiscrepancyStatus;
  sourceRecords: RecordRef[];
  targetRecords: RecordRef[];
  fieldDiffs: FieldDiffResult[];
  /** ソート・注目度用の最大絶対数値差異 */
  maxAbsNumericDiff: number;
  /** 主比較項目（最初の数値比較項目）の差異額 */
  primaryNumericDiff: number | null;
}

export interface FieldSummary {
  fieldId: string;
  label: string;
  compareType: CompareField['compareType'];
  sourceTotal: number | null;
  targetTotal: number | null;
  netDiffTotal: number | null;
  absDiffTotal: number | null;
  mismatchCount: number;
  withinToleranceCount: number;
}

export interface ReconciliationCounts {
  matched: number;
  withinTolerance: number;
  valueMismatch: number;
  sourceOnly: number;
  targetOnly: number;
  duplicateKey: number;
  /** 要確認の不一致総数（valueMismatch + sourceOnly + targetOnly + duplicateKey） */
  discrepancyTotal: number;
}

export interface ReconciliationResult {
  executedAt: string;
  totalKeys: number;
  sourceRecordCount: number;
  targetRecordCount: number;
  counts: ReconciliationCounts;
  /** 一致率（(matched + withinTolerance) / totalKeys * 100） */
  matchRate: number;
  fieldSummaries: FieldSummary[];
  rows: ReconciliationRow[];
}

export type ToleranceOverride = Partial<
  Pick<
    CompareField,
    | 'numberToleranceMode'
    | 'numberToleranceValue'
    | 'dateToleranceDays'
    | 'ignoreCase'
    | 'ignoreWhitespace'
    | 'ignoreWidth'
  >
>;

export type ToleranceOverrides = Record<string, ToleranceOverride>;

export interface ReconcileParams {
  condition: PluginCondition;
  sourceRecords: kintoneAPI.RecordData[];
  targetRecords: kintoneAPI.RecordData[];
  sourceFieldLabels?: Record<string, string>;
  targetFieldLabels?: Record<string, string>;
  toleranceOverrides?: ToleranceOverrides;
  executedAt?: string;
}

const KEY_SEPARATOR = '\u001F';
const MS_PER_DAY = 86_400_000;
const FLOAT_EPSILON = 1e-9;

export const roundFloat = (value: number, decimals = 6): number => {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
};

/**
 * kintone レコードの指定フィールドから表示・比較用のテキスト値を抽出する。
 */
export const extractFieldText = (record: kintoneAPI.RecordData, fieldCode: string): string => {
  const field = record[fieldCode];
  if (!field || field.value === null || field.value === undefined) {
    return '';
  }
  const value = field.value;
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const entity = item as { name?: string; code?: string };
          return entity.name ?? entity.code ?? '';
        }
        return '';
      })
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    const entity = value as { name?: string; code?: string };
    return entity.name ?? entity.code ?? '';
  }
  return '';
};

export const normalizeKeyPart = (raw: string, norm: KeyNormalization): string => {
  let result = raw;
  if (norm.normalizeWidth) {
    result = result.normalize('NFKC');
  }
  if (norm.trim) {
    result = result.trim();
  }
  if (norm.ignoreCase) {
    result = result.toLowerCase();
  }
  return result;
};

export const parseNumericValue = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const cleaned = trimmed.normalize('NFKC').replace(/,/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const DATE_ONLY_REGEX = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

/**
 * 日付・日時文字列を日付単位（UTC 00:00:00 のミリ秒）に変換する。
 * DATE 型（YYYY-MM-DD）はタイムゾーン影響を受けないよう直接 UTC 日付として扱う。
 */
export const parseDateToUtcDayMs = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const ms = Date.UTC(year, month - 1, day);
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return ms;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const aggregateNumeric = (
  records: kintoneAPI.RecordData[],
  fieldCode: string,
  aggregation: CompareField['aggregation']
): { value: number | null; raw: string } => {
  if (records.length === 0) {
    return { value: null, raw: '' };
  }
  if (aggregation === 'count') {
    return { value: records.length, raw: String(records.length) };
  }
  if (aggregation === 'first') {
    const firstRecord = records[0];
    if (!firstRecord) {
      return { value: null, raw: '' };
    }
    const raw = extractFieldText(firstRecord, fieldCode);
    const value = parseNumericValue(raw);
    return { value, raw: value !== null ? String(value) : raw };
  }
  // 'sum'
  let sum = 0;
  let hasAnyNumeric = false;
  let firstNonEmptyRaw = '';
  for (const record of records) {
    const raw = extractFieldText(record, fieldCode);
    if (!firstNonEmptyRaw && raw.trim()) {
      firstNonEmptyRaw = raw;
    }
    const parsed = parseNumericValue(raw);
    if (parsed !== null) {
      sum += parsed;
      hasAnyNumeric = true;
    }
  }
  if (!hasAnyNumeric) {
    return { value: null, raw: firstNonEmptyRaw };
  }
  const rounded = roundFloat(sum);
  return { value: rounded, raw: String(rounded) };
};

const formatToleranceSummary = (field: CompareField): string => {
  if (field.compareType === 'number') {
    if (field.numberToleranceMode === 'absolute' && field.numberToleranceValue > 0) {
      return `±${field.numberToleranceValue.toLocaleString()}`;
    }
    if (field.numberToleranceMode === 'percentage' && field.numberToleranceValue > 0) {
      return `±${field.numberToleranceValue}%`;
    }
    return '完全一致';
  }
  if (field.compareType === 'date') {
    return field.dateToleranceDays > 0 ? `±${field.dateToleranceDays}日` : '完全一致';
  }
  const rules: string[] = [];
  if (field.ignoreCase) rules.push('大小無視');
  if (field.ignoreWhitespace) rules.push('空白無視');
  if (field.ignoreWidth) rules.push('全半角無視');
  return rules.length > 0 ? rules.join('・') : '完全一致';
};

const normalizeTextForCompare = (raw: string, field: CompareField): string => {
  let result = raw;
  if (field.ignoreWidth) {
    result = result.normalize('NFKC');
  }
  if (field.ignoreWhitespace) {
    result = result.replace(/\s+/g, ' ').trim();
  }
  if (field.ignoreCase) {
    result = result.toLowerCase();
  }
  return result;
};

const compareFieldRecords = (
  field: CompareField,
  sourceRecords: kintoneAPI.RecordData[],
  targetRecords: kintoneAPI.RecordData[],
  label: string
): FieldDiffResult => {
  const toleranceSummary = formatToleranceSummary(field);
  const hasSource = sourceRecords.length > 0;
  const hasTarget = targetRecords.length > 0;

  if (field.compareType === 'number') {
    const src = aggregateNumeric(sourceRecords, field.sourceFieldCode, field.aggregation);
    const tgt = aggregateNumeric(targetRecords, field.targetFieldCode, field.aggregation);

    if (!hasSource || !hasTarget) {
      const diffNumber =
        hasSource && src.value !== null
          ? src.value
          : hasTarget && tgt.value !== null
            ? roundFloat(-tgt.value)
            : null;
      return {
        fieldId: field.id,
        label,
        compareType: 'number',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: src.raw,
        targetRaw: tgt.raw,
        sourceNumber: src.value,
        targetNumber: tgt.value,
        diffNumber,
        diffPercent: null,
        diffDays: null,
        status: 'missing',
        toleranceSummary,
      };
    }

    if (src.value === null && tgt.value === null) {
      const bothEmptyOrSame = src.raw.trim() === tgt.raw.trim();
      return {
        fieldId: field.id,
        label,
        compareType: 'number',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: src.raw,
        targetRaw: tgt.raw,
        sourceNumber: null,
        targetNumber: null,
        diffNumber: bothEmptyOrSame ? 0 : null,
        diffPercent: bothEmptyOrSame ? 0 : null,
        diffDays: null,
        status: bothEmptyOrSame ? 'matched' : 'mismatch',
        toleranceSummary,
      };
    }

    if (src.value === null || tgt.value === null) {
      const diffNumber =
        src.value !== null ? src.value : tgt.value !== null ? roundFloat(-tgt.value) : null;
      return {
        fieldId: field.id,
        label,
        compareType: 'number',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: src.raw,
        targetRaw: tgt.raw,
        sourceNumber: src.value,
        targetNumber: tgt.value,
        diffNumber,
        diffPercent: null,
        diffDays: null,
        status: 'mismatch',
        toleranceSummary,
      };
    }

    const diffNumber = roundFloat(src.value - tgt.value);
    const absDiff = Math.abs(diffNumber);
    const maxAbs = Math.max(Math.abs(src.value), Math.abs(tgt.value));
    const diffPercent =
      maxAbs === 0 ? (absDiff === 0 ? 0 : null) : roundFloat((absDiff / maxAbs) * 100, 2);

    let status: FieldDiffStatus = 'mismatch';
    if (absDiff <= FLOAT_EPSILON) {
      status = 'matched';
    } else if (
      field.numberToleranceMode === 'absolute' &&
      field.numberToleranceValue > 0 &&
      absDiff <= field.numberToleranceValue + FLOAT_EPSILON
    ) {
      status = 'within_tolerance';
    } else if (
      field.numberToleranceMode === 'percentage' &&
      field.numberToleranceValue > 0 &&
      maxAbs > 0 &&
      (absDiff / maxAbs) * 100 <= field.numberToleranceValue + FLOAT_EPSILON
    ) {
      status = 'within_tolerance';
    }

    return {
      fieldId: field.id,
      label,
      compareType: 'number',
      sourceFieldCode: field.sourceFieldCode,
      targetFieldCode: field.targetFieldCode,
      sourceRaw: src.raw,
      targetRaw: tgt.raw,
      sourceNumber: src.value,
      targetNumber: tgt.value,
      diffNumber,
      diffPercent,
      diffDays: null,
      status,
      toleranceSummary,
    };
  }

  if (field.compareType === 'date') {
    const firstSource = sourceRecords[0];
    const firstTarget = targetRecords[0];
    const srcRaw = firstSource ? extractFieldText(firstSource, field.sourceFieldCode) : '';
    const tgtRaw = firstTarget ? extractFieldText(firstTarget, field.targetFieldCode) : '';

    if (!hasSource || !hasTarget) {
      return {
        fieldId: field.id,
        label,
        compareType: 'date',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: srcRaw,
        targetRaw: tgtRaw,
        sourceNumber: null,
        targetNumber: null,
        diffNumber: null,
        diffPercent: null,
        diffDays: null,
        status: 'missing',
        toleranceSummary,
      };
    }

    const srcMs = parseDateToUtcDayMs(srcRaw);
    const tgtMs = parseDateToUtcDayMs(tgtRaw);

    if (srcMs === null && tgtMs === null) {
      return {
        fieldId: field.id,
        label,
        compareType: 'date',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: srcRaw,
        targetRaw: tgtRaw,
        sourceNumber: null,
        targetNumber: null,
        diffNumber: null,
        diffPercent: null,
        diffDays: null,
        status: srcRaw.trim() === tgtRaw.trim() ? 'matched' : 'mismatch',
        toleranceSummary,
      };
    }

    if (srcMs === null || tgtMs === null) {
      return {
        fieldId: field.id,
        label,
        compareType: 'date',
        sourceFieldCode: field.sourceFieldCode,
        targetFieldCode: field.targetFieldCode,
        sourceRaw: srcRaw,
        targetRaw: tgtRaw,
        sourceNumber: null,
        targetNumber: null,
        diffNumber: null,
        diffPercent: null,
        diffDays: null,
        status: 'mismatch',
        toleranceSummary,
      };
    }

    const diffDays = Math.round((srcMs - tgtMs) / MS_PER_DAY);
    let status: FieldDiffStatus = 'mismatch';
    if (diffDays === 0) {
      status = 'matched';
    } else if (Math.abs(diffDays) <= field.dateToleranceDays) {
      status = 'within_tolerance';
    }

    return {
      fieldId: field.id,
      label,
      compareType: 'date',
      sourceFieldCode: field.sourceFieldCode,
      targetFieldCode: field.targetFieldCode,
      sourceRaw: srcRaw,
      targetRaw: tgtRaw,
      sourceNumber: null,
      targetNumber: null,
      diffNumber: null,
      diffPercent: null,
      diffDays,
      status,
      toleranceSummary,
    };
  }

  // 'text'
  const firstSource = sourceRecords[0];
  const firstTarget = targetRecords[0];
  const srcRaw = firstSource ? extractFieldText(firstSource, field.sourceFieldCode) : '';
  const tgtRaw = firstTarget ? extractFieldText(firstTarget, field.targetFieldCode) : '';

  if (!hasSource || !hasTarget) {
    return {
      fieldId: field.id,
      label,
      compareType: 'text',
      sourceFieldCode: field.sourceFieldCode,
      targetFieldCode: field.targetFieldCode,
      sourceRaw: srcRaw,
      targetRaw: tgtRaw,
      sourceNumber: null,
      targetNumber: null,
      diffNumber: null,
      diffPercent: null,
      diffDays: null,
      status: 'missing',
      toleranceSummary,
    };
  }

  let status: FieldDiffStatus = 'mismatch';
  if (srcRaw === tgtRaw) {
    status = 'matched';
  } else if (normalizeTextForCompare(srcRaw, field) === normalizeTextForCompare(tgtRaw, field)) {
    status = 'within_tolerance';
  }

  return {
    fieldId: field.id,
    label,
    compareType: 'text',
    sourceFieldCode: field.sourceFieldCode,
    targetFieldCode: field.targetFieldCode,
    sourceRaw: srcRaw,
    targetRaw: tgtRaw,
    sourceNumber: null,
    targetNumber: null,
    diffNumber: null,
    diffPercent: null,
    diffDays: null,
    status,
    toleranceSummary,
  };
};

const toRecordRef = (
  record: kintoneAPI.RecordData,
  displayFieldCodes: string[],
  compareFieldCodes: string[]
): RecordRef => {
  const id = extractFieldText(record, '$id');
  const displayValues: Record<string, string> = {};
  for (const code of displayFieldCodes) {
    if (code) {
      displayValues[code] = extractFieldText(record, code);
    }
  }
  const compareValues: Record<string, string> = {};
  for (const code of compareFieldCodes) {
    if (code) {
      compareValues[code] = extractFieldText(record, code);
    }
  }
  return { id, displayValues, compareValues };
};

interface KeyGroup {
  normalizedKey: string;
  hasEmptyKey: boolean;
  displayKeys: DisplayKeyEntry[];
  sourceRecords: kintoneAPI.RecordData[];
  targetRecords: kintoneAPI.RecordData[];
}

export const isDiscrepancyStatus = (status: DiscrepancyStatus): boolean =>
  status !== 'matched' && status !== 'within_tolerance';

/**
 * 2つのアプリのレコード群を照合し、差異行とサマリーを生成する純粋関数。
 */
export const reconcileRecords = ({
  condition,
  sourceRecords,
  targetRecords,
  sourceFieldLabels = {},
  targetFieldLabels = {},
  toleranceOverrides = {},
  executedAt = new Date().toISOString(),
}: ReconcileParams): ReconciliationResult => {
  const keyMappings = getValidKeyMappings(condition);
  const rawCompareFields = getValidCompareFields(condition);
  const compareFields: CompareField[] = rawCompareFields.map((field) => {
    const override = toleranceOverrides[field.id];
    if (!override) return field;
    return {
      ...field,
      ...override,
      numberToleranceMode: (override.numberToleranceMode ??
        field.numberToleranceMode) as NumberToleranceMode,
    };
  });

  const groups = new Map<string, KeyGroup>();
  let emptySourceSeq = 0;
  let emptyTargetSeq = 0;

  // 自アプリ（照合元）のグルーピング
  for (const record of sourceRecords) {
    const rawParts = keyMappings.map((m) => extractFieldText(record, m.sourceFieldCode));
    const normParts = rawParts.map((part) => normalizeKeyPart(part, condition.keyNormalization));
    const isEmpty = normParts.every((part) => part === '');
    const recordId = extractFieldText(record, '$id') || String(++emptySourceSeq);
    const normalizedKey = isEmpty
      ? `__EMPTY_SOURCE_${recordId}_${++emptySourceSeq}`
      : normParts.join(KEY_SEPARATOR);

    let group = groups.get(normalizedKey);
    if (!group) {
      group = {
        normalizedKey,
        hasEmptyKey: isEmpty,
        displayKeys: keyMappings.map((m, idx) => ({
          sourceFieldCode: m.sourceFieldCode,
          targetFieldCode: m.targetFieldCode,
          label: sourceFieldLabels[m.sourceFieldCode] || m.sourceFieldCode,
          value: rawParts[idx] || '',
        })),
        sourceRecords: [],
        targetRecords: [],
      };
      groups.set(normalizedKey, group);
    }
    group.sourceRecords.push(record);
  }

  // 照合先アプリのグルーピング
  for (const record of targetRecords) {
    const rawParts = keyMappings.map((m) => extractFieldText(record, m.targetFieldCode));
    const normParts = rawParts.map((part) => normalizeKeyPart(part, condition.keyNormalization));
    const isEmpty = normParts.every((part) => part === '');
    const recordId = extractFieldText(record, '$id') || String(++emptyTargetSeq);
    const normalizedKey = isEmpty
      ? `__EMPTY_TARGET_${recordId}_${++emptyTargetSeq}`
      : normParts.join(KEY_SEPARATOR);

    let group = groups.get(normalizedKey);
    if (!group) {
      group = {
        normalizedKey,
        hasEmptyKey: isEmpty,
        displayKeys: keyMappings.map((m, idx) => ({
          sourceFieldCode: m.sourceFieldCode,
          targetFieldCode: m.targetFieldCode,
          label:
            sourceFieldLabels[m.sourceFieldCode] ||
            targetFieldLabels[m.targetFieldCode] ||
            m.targetFieldCode,
          value: rawParts[idx] || '',
        })),
        sourceRecords: [],
        targetRecords: [],
      };
      groups.set(normalizedKey, group);
    }
    group.targetRecords.push(record);
  }

  const sourceCompareCodes = compareFields.map((f) => f.sourceFieldCode);
  const targetCompareCodes = compareFields.map((f) => f.targetFieldCode);

  const counts: ReconciliationCounts = {
    matched: 0,
    withinTolerance: 0,
    valueMismatch: 0,
    sourceOnly: 0,
    targetOnly: 0,
    duplicateKey: 0,
    discrepancyTotal: 0,
  };

  // 各比較項目のサマリー集計器
  const fieldSummaryAcc = compareFields.map((field) => ({
    field,
    label: field.label || sourceFieldLabels[field.sourceFieldCode] || field.sourceFieldCode,
    sourceTotal: 0,
    targetTotal: 0,
    absDiffTotal: 0,
    hasNumericData: false,
    mismatchCount: 0,
    withinToleranceCount: 0,
  }));

  const rows: ReconciliationRow[] = [];
  const primaryNumericFieldIndex = compareFields.findIndex((f) => f.compareType === 'number');

  for (const group of groups.values()) {
    const hasSource = group.sourceRecords.length > 0;
    const hasTarget = group.targetRecords.length > 0;

    const fieldDiffs: FieldDiffResult[] = compareFields.map((field, index) => {
      const label = fieldSummaryAcc[index]?.label ?? field.sourceFieldCode;
      return compareFieldRecords(field, group.sourceRecords, group.targetRecords, label);
    });

    // ステータス決定
    let status: DiscrepancyStatus;
    if (!hasTarget) {
      status = 'source_only';
    } else if (!hasSource) {
      status = 'target_only';
    } else if (
      condition.duplicateKeyMode === 'detect_duplicate' &&
      (group.sourceRecords.length > 1 || group.targetRecords.length > 1)
    ) {
      status = 'duplicate_key';
    } else if (fieldDiffs.some((d) => d.status === 'mismatch' || d.status === 'missing')) {
      status = 'value_mismatch';
    } else if (fieldDiffs.some((d) => d.status === 'within_tolerance')) {
      status = 'within_tolerance';
    } else {
      status = 'matched';
    }

    switch (status) {
      case 'matched':
        counts.matched += 1;
        break;
      case 'within_tolerance':
        counts.withinTolerance += 1;
        break;
      case 'value_mismatch':
        counts.valueMismatch += 1;
        break;
      case 'source_only':
        counts.sourceOnly += 1;
        break;
      case 'target_only':
        counts.targetOnly += 1;
        break;
      case 'duplicate_key':
        counts.duplicateKey += 1;
        break;
    }

    let maxAbsNumericDiff = 0;
    let primaryNumericDiff: number | null = null;

    fieldDiffs.forEach((diff, idx) => {
      const acc = fieldSummaryAcc[idx];
      if (!acc) return;
      if (diff.compareType === 'number') {
        if (diff.sourceNumber !== null) {
          acc.sourceTotal += diff.sourceNumber;
          acc.hasNumericData = true;
        }
        if (diff.targetNumber !== null) {
          acc.targetTotal += diff.targetNumber;
          acc.hasNumericData = true;
        }
        if (diff.diffNumber !== null) {
          const abs = Math.abs(diff.diffNumber);
          if (diff.status === 'mismatch' || diff.status === 'missing') {
            acc.absDiffTotal += abs;
          }
          if (abs > maxAbsNumericDiff) {
            maxAbsNumericDiff = abs;
          }
        }
        if (idx === primaryNumericFieldIndex) {
          primaryNumericDiff = diff.diffNumber;
        }
      }
      if (diff.status === 'mismatch' || diff.status === 'missing') {
        acc.mismatchCount += 1;
      } else if (diff.status === 'within_tolerance') {
        acc.withinToleranceCount += 1;
      }
    });

    rows.push({
      rowId: group.normalizedKey,
      normalizedKey: group.normalizedKey,
      displayKeys: group.displayKeys,
      hasEmptyKey: group.hasEmptyKey,
      status,
      sourceRecords: group.sourceRecords.map((r) =>
        toRecordRef(r, condition.sourceDisplayFieldCodes, sourceCompareCodes)
      ),
      targetRecords: group.targetRecords.map((r) =>
        toRecordRef(r, condition.targetDisplayFieldCodes, targetCompareCodes)
      ),
      fieldDiffs,
      maxAbsNumericDiff: roundFloat(maxAbsNumericDiff),
      primaryNumericDiff,
    });
  }

  counts.discrepancyTotal =
    counts.valueMismatch + counts.sourceOnly + counts.targetOnly + counts.duplicateKey;

  const totalKeys = rows.length;
  const matchRate =
    totalKeys === 0
      ? 100
      : roundFloat(((counts.matched + counts.withinTolerance) / totalKeys) * 100, 1);

  const fieldSummaries: FieldSummary[] = fieldSummaryAcc.map((acc) => {
    if (acc.field.compareType !== 'number' || !acc.hasNumericData) {
      return {
        fieldId: acc.field.id,
        label: acc.label,
        compareType: acc.field.compareType,
        sourceTotal: null,
        targetTotal: null,
        netDiffTotal: null,
        absDiffTotal: null,
        mismatchCount: acc.mismatchCount,
        withinToleranceCount: acc.withinToleranceCount,
      };
    }
    const sourceTotal = roundFloat(acc.sourceTotal);
    const targetTotal = roundFloat(acc.targetTotal);
    return {
      fieldId: acc.field.id,
      label: acc.label,
      compareType: 'number',
      sourceTotal,
      targetTotal,
      netDiffTotal: roundFloat(sourceTotal - targetTotal),
      absDiffTotal: roundFloat(acc.absDiffTotal),
      mismatchCount: acc.mismatchCount,
      withinToleranceCount: acc.withinToleranceCount,
    };
  });

  return {
    executedAt,
    totalKeys,
    sourceRecordCount: sourceRecords.length,
    targetRecordCount: targetRecords.length,
    counts,
    matchRate,
    fieldSummaries,
    rows,
  };
};
