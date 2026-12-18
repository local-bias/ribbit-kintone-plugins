import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { OverwriteMode, TargetScope } from '@/schema/plugin-config';
import {
  isSafeFieldCode,
  type TemplateFieldEntry,
  type TemplatePayloadV1,
} from '@/schema/template-payload';

/**
 * サブテーブル内セルとしても利用可能な編集可能 kintone フィールド型（ホワイトリスト 15 種）
 */
export const TEMPLATABLE_CELL_FIELD_TYPES = new Set<string>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'LINK',
  'DATE',
  'TIME',
  'DATETIME',
  'DROP_DOWN',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
]);

/**
 * トップレベルでテンプレート対象にできる編集可能 kintone フィールド型（ホワイトリスト 16 種）
 */
export const TEMPLATABLE_FIELD_TYPES = new Set<string>([
  ...TEMPLATABLE_CELL_FIELD_TYPES,
  'SUBTABLE',
]);

const TEXT_COMPATIBLE_TYPES = new Set<string>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'LINK',
]);

const STRING_ARRAY_TYPES = new Set<string>(['CHECK_BOX', 'MULTI_SELECT']);

const ENTITY_ARRAY_TYPES = new Set<string>(['USER_SELECT', 'ORGANIZATION_SELECT', 'GROUP_SELECT']);

const ARRAY_VALUE_TYPES = new Set<string>([...STRING_ARRAY_TYPES, ...ENTITY_ARRAY_TYPES, 'FILE']);

const SINGLE_CHOICE_TYPES = new Set<string>(['DROP_DOWN', 'RADIO_BUTTON']);

const NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export const isTemplatableFieldType = (type: string): boolean => TEMPLATABLE_FIELD_TYPES.has(type);

export const isTemplatableSubtableCellType = (type: string): boolean =>
  TEMPLATABLE_CELL_FIELD_TYPES.has(type);

type FieldLike = {
  type: string;
  value: unknown;
  disabled?: boolean;
  lookup?: boolean | 'CLEAR';
};

type SubtableRowLike = {
  id?: string;
  value: Record<string, FieldLike>;
};

export type RecordLike = Record<string, FieldLike>;

export type FormFieldsMap = Record<string, kintoneAPI.FieldProperty>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isValidCalendarDate = (value: string): boolean => {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

const isValidDateTimeString = (value: string): boolean => {
  if (!DATETIME_PATTERN.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidCalendarDate(datePart)) return false;
  return !Number.isNaN(Date.parse(value));
};

const cloneSerializable = <T>(value: T): T => {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneSerializable(item)) as unknown as T;
  }
  const cloned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (Object.hasOwn(value, k) && isSafeFieldCode(k) && v !== undefined) {
      cloned[k] = cloneSerializable(v);
    }
  }
  return cloned as T;
};

/**
 * フォーム定義からルックアップのコピー先（編集不可）フィールドコード集合を抽出する。
 */
export const collectLookupTargetFieldCodes = (formFields?: FormFieldsMap): Set<string> => {
  const result = new Set<string>();
  if (!formFields) {
    return result;
  }

  const collectFromProperty = (prop: kintoneAPI.FieldProperty) => {
    if ('lookup' in prop && prop.lookup && typeof prop.lookup === 'object') {
      const mappings = (prop.lookup as { fieldMappings?: Array<{ field: string }> }).fieldMappings;
      if (Array.isArray(mappings)) {
        for (const mapping of mappings) {
          if (mapping && typeof mapping.field === 'string') {
            result.add(mapping.field);
          }
        }
      }
    }
    if (prop.type === 'SUBTABLE' && 'fields' in prop && prop.fields) {
      for (const subProp of Object.values(prop.fields)) {
        collectFromProperty(subProp);
      }
    }
  };

  for (const prop of Object.values(formFields)) {
    collectFromProperty(prop);
  }
  return result;
};

/**
 * フォーム定義から自動計算式が設定された編集不可フィールド（SINGLE_LINE_TEXT の expression 付き）を抽出する。
 */
export const collectExpressionReadonlyFieldCodes = (formFields?: FormFieldsMap): Set<string> => {
  const result = new Set<string>();
  if (!formFields) {
    return result;
  }

  const visit = (prop: kintoneAPI.FieldProperty) => {
    if (
      prop.type === 'SINGLE_LINE_TEXT' &&
      'expression' in prop &&
      typeof prop.expression === 'string' &&
      prop.expression.trim() !== ''
    ) {
      result.add(prop.code);
    }
    if (prop.type === 'SUBTABLE' && 'fields' in prop && prop.fields) {
      for (const subProp of Object.values(prop.fields)) {
        visit(subProp);
      }
    }
  };

  for (const prop of Object.values(formFields)) {
    visit(prop);
  }
  return result;
};

/**
 * フォーム定義から編集不可（ルックアップコピー先・自動計算式付き文字列）フィールドコード集合を抽出する。
 */
export const collectReadonlyFieldCodes = (formFields?: FormFieldsMap): Set<string> => {
  const lookupTargets = collectLookupTargetFieldCodes(formFields);
  const expressionFields = collectExpressionReadonlyFieldCodes(formFields);
  return new Set([...lookupTargets, ...expressionFields]);
};

/**
 * フォーム定義（Record マップまたは配列）からテンプレート対象にできるフィールドのみをコードキーのマップとして抽出する（設定UI・保存ダイアログ共通）。
 */
export const filterTemplatableFormFields = (
  formFields: FormFieldsMap | readonly kintoneAPI.FieldProperty[]
): FormFieldsMap => {
  const map: FormFieldsMap = Array.isArray(formFields)
    ? Object.fromEntries(formFields.map((prop) => [prop.code, prop]))
    : (formFields as FormFieldsMap);
  const readonlyCodes = collectReadonlyFieldCodes(map);
  const result: FormFieldsMap = {};
  for (const [code, prop] of Object.entries(map)) {
    if (isTemplatableFieldType(prop.type) && !readonlyCodes.has(code)) {
      result[code] = prop;
    }
  }
  return result;
};

/**
 * フォーム定義からルックアップ元フィールドコード集合を抽出する。
 */
export const collectLookupSourceFieldCodes = (formFields?: FormFieldsMap): Set<string> => {
  const result = new Set<string>();
  if (!formFields) {
    return result;
  }

  const visit = (prop: kintoneAPI.FieldProperty) => {
    if ('lookup' in prop && prop.lookup && typeof prop.lookup === 'object') {
      result.add(prop.code);
    }
    if (prop.type === 'SUBTABLE' && 'fields' in prop && prop.fields) {
      for (const subProp of Object.values(prop.fields)) {
        visit(subProp);
      }
    }
  };

  for (const prop of Object.values(formFields)) {
    visit(prop);
  }
  return result;
};

const getFieldValidOptions = (prop?: kintoneAPI.FieldProperty): Set<string> | null => {
  if (!prop || !('options' in prop) || !prop.options || typeof prop.options !== 'object') {
    return null;
  }
  return new Set(Object.keys(prop.options));
};

const getSubtableFieldProperty = (
  formFields: FormFieldsMap | undefined,
  subtableCode: string,
  cellCode: string
): kintoneAPI.FieldProperty | undefined => {
  const subtableProp = formFields?.[subtableCode];
  if (subtableProp?.type === 'SUBTABLE' && 'fields' in subtableProp && subtableProp.fields) {
    return subtableProp.fields[cellCode];
  }
  return undefined;
};

/**
 * フィールドの現在値が「空」かどうかを判定する。
 * サブテーブルは0行、または全行の全編集可能セルが空の場合に空とみなす。
 */
export const isFieldValueEmpty = (field: FieldLike): boolean => {
  const { type, value } = field;
  if (value === null || value === undefined || value === '') {
    return true;
  }
  if (type === 'SUBTABLE') {
    if (!Array.isArray(value) || value.length === 0) {
      return true;
    }
    return value.every((row) => {
      if (!isPlainObject(row) || !isPlainObject(row.value)) {
        return true;
      }
      return Object.values(row.value).every((cell) => {
        if (!isPlainObject(cell) || typeof cell.type !== 'string') {
          return true;
        }
        if (!isTemplatableSubtableCellType(cell.type)) {
          return true;
        }
        return isFieldValueEmpty(cell as FieldLike);
      });
    });
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return false;
};

/**
 * サブテーブル行配列をテンプレート保存用（行ID除去・読み取り専用セル除外）にサニタイズする。
 */
const sanitizeSubtableForExtract = (
  rows: unknown,
  readonlyCodes: Set<string>
): Array<{ value: Record<string, TemplateFieldEntry> }> => {
  if (!Array.isArray(rows)) {
    return [];
  }
  const sanitizedRows: Array<{ value: Record<string, TemplateFieldEntry> }> = [];
  for (const row of rows) {
    if (!isPlainObject(row) || !isPlainObject(row.value)) {
      continue;
    }
    const cells: Record<string, TemplateFieldEntry> = {};
    for (const [cellCode, cell] of Object.entries(row.value)) {
      if (!Object.hasOwn(row.value, cellCode) || !isSafeFieldCode(cellCode)) {
        continue;
      }
      if (!isPlainObject(cell) || typeof cell.type !== 'string') {
        continue;
      }
      if (!isTemplatableSubtableCellType(cell.type) || readonlyCodes.has(cellCode)) {
        continue;
      }
      if (cell.disabled === true) {
        continue;
      }
      cells[cellCode] = {
        type: cell.type,
        value: cloneSerializable(cell.value),
      };
    }
    sanitizedRows.push({ value: cells });
  }
  return sanitizedRows;
};

export type ExtractTemplateParams = {
  record: RecordLike;
  scope: TargetScope;
  targetFieldCodes?: readonly string[];
  excludeFieldCodes?: readonly string[];
  formFields?: FormFieldsMap;
};

/**
 * 現在の kintone レコードからテンプレートデータ（TemplatePayloadV1）を抽出する。
 */
export const extractTemplatePayload = ({
  record,
  scope,
  targetFieldCodes = [],
  excludeFieldCodes = [],
  formFields,
}: ExtractTemplateParams): TemplatePayloadV1 => {
  const targetSet = new Set(targetFieldCodes);
  const excludeSet = new Set(excludeFieldCodes);
  const readonlyCodes = collectReadonlyFieldCodes(formFields);

  const fields: Record<string, TemplateFieldEntry> = {};

  for (const [code, field] of Object.entries(record)) {
    if (!Object.hasOwn(record, code) || !isSafeFieldCode(code)) {
      continue;
    }
    if (!field || typeof field.type !== 'string') {
      continue;
    }
    if (!isTemplatableFieldType(field.type) || readonlyCodes.has(code) || field.disabled === true) {
      continue;
    }
    if (scope === 'specific') {
      if (!targetSet.has(code)) {
        continue;
      }
    } else if (excludeSet.has(code)) {
      continue;
    }

    if (field.type === 'SUBTABLE') {
      fields[code] = {
        type: 'SUBTABLE',
        value: sanitizeSubtableForExtract(field.value, readonlyCodes),
      };
    } else {
      fields[code] = {
        type: field.type,
        value: cloneSerializable(field.value),
      };
    }
  }

  return {
    version: 1,
    scope,
    fieldCodes: Object.keys(fields),
    fields,
  };
};

export type SkipReason =
  | 'not-found'
  | 'readonly'
  | 'out-of-scope'
  | 'not-empty'
  | 'type-mismatch'
  | 'invalid-value';

export type ApplyTemplateResult = {
  record: RecordLike;
  appliedFields: string[];
  skippedFields: Array<{ code: string; reason: SkipReason }>;
};

const isTypeCompatible = (sourceType: string | undefined, targetType: string): boolean => {
  if (!sourceType) {
    return true;
  }
  if (sourceType === targetType) {
    return true;
  }
  return TEXT_COMPATIBLE_TYPES.has(sourceType) && TEXT_COMPATIBLE_TYPES.has(targetType);
};

const coerceScalarOrCollectionValue = (
  targetType: string,
  rawValue: unknown,
  fieldProp?: kintoneAPI.FieldProperty
): { ok: true; value: unknown } | { ok: false } => {
  if (STRING_ARRAY_TYPES.has(targetType)) {
    if (!Array.isArray(rawValue)) {
      return { ok: false };
    }
    const strings = rawValue.filter((item): item is string => typeof item === 'string');
    if (strings.length !== rawValue.length) {
      return { ok: false };
    }
    const validOptions = getFieldValidOptions(fieldProp);
    if (validOptions) {
      return { ok: true, value: strings.filter((item) => validOptions.has(item)) };
    }
    return { ok: true, value: [...strings] };
  }

  if (ENTITY_ARRAY_TYPES.has(targetType)) {
    if (!Array.isArray(rawValue)) {
      return { ok: false };
    }
    const entities: Array<{ code: string; name?: string }> = [];
    for (const item of rawValue) {
      if (typeof item === 'string' && item.trim() !== '') {
        entities.push({ code: item.trim() });
      } else if (isPlainObject(item) && typeof item.code === 'string' && item.code.trim() !== '') {
        entities.push(
          typeof item.name === 'string' ? { code: item.code, name: item.name } : { code: item.code }
        );
      } else {
        return { ok: false };
      }
    }
    return { ok: true, value: entities };
  }

  if (SINGLE_CHOICE_TYPES.has(targetType)) {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      if (targetType === 'RADIO_BUTTON') {
        return { ok: false };
      }
      return { ok: true, value: '' };
    }
    if (typeof rawValue !== 'string') {
      return { ok: false };
    }
    const validOptions = getFieldValidOptions(fieldProp);
    if (validOptions && !validOptions.has(rawValue)) {
      return { ok: false };
    }
    return { ok: true, value: rawValue };
  }

  if (targetType === 'NUMBER') {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return { ok: true, value: '' };
    }
    if (typeof rawValue === 'number') {
      return Number.isFinite(rawValue) ? { ok: true, value: String(rawValue) } : { ok: false };
    }
    if (typeof rawValue === 'string') {
      const trimmed = rawValue.trim();
      if (trimmed === '') return { ok: true, value: '' };
      return NUMBER_PATTERN.test(trimmed) ? { ok: true, value: trimmed } : { ok: false };
    }
    return { ok: false };
  }

  if (targetType === 'DATE') {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return { ok: true, value: '' };
    }
    if (typeof rawValue !== 'string') return { ok: false };
    const trimmed = rawValue.trim();
    if (trimmed === '') return { ok: true, value: '' };
    return isValidCalendarDate(trimmed) ? { ok: true, value: trimmed } : { ok: false };
  }

  if (targetType === 'TIME') {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return { ok: true, value: '' };
    }
    if (typeof rawValue !== 'string') return { ok: false };
    const trimmed = rawValue.trim();
    if (trimmed === '') return { ok: true, value: '' };
    return TIME_PATTERN.test(trimmed) ? { ok: true, value: trimmed } : { ok: false };
  }

  if (targetType === 'DATETIME') {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return { ok: true, value: '' };
    }
    if (typeof rawValue !== 'string') return { ok: false };
    const trimmed = rawValue.trim();
    if (trimmed === '') return { ok: true, value: '' };
    return isValidDateTimeString(trimmed) ? { ok: true, value: trimmed } : { ok: false };
  }

  // SINGLE_LINE_TEXT, MULTI_LINE_TEXT, RICH_TEXT, LINK
  if (rawValue === null || rawValue === undefined) {
    return { ok: true, value: '' };
  }
  if (typeof rawValue === 'string') {
    return { ok: true, value: rawValue };
  }
  if (typeof rawValue === 'number' || typeof rawValue === 'boolean') {
    return { ok: true, value: String(rawValue) };
  }
  return { ok: false };
};

const getDefaultSubtableCellValue = (
  colType: string,
  colProp: kintoneAPI.FieldProperty | undefined,
  sampleCell: FieldLike | undefined
): unknown => {
  if (ARRAY_VALUE_TYPES.has(colType)) {
    return [];
  }
  if (colType === 'RADIO_BUTTON') {
    if (colProp && 'defaultValue' in colProp && typeof colProp.defaultValue === 'string') {
      const defaultOpt = colProp.defaultValue;
      if (defaultOpt) return defaultOpt;
    }
    if (sampleCell && typeof sampleCell.value === 'string' && sampleCell.value !== '') {
      return sampleCell.value;
    }
    if (colProp && 'options' in colProp && colProp.options && typeof colProp.options === 'object') {
      const firstKey = Object.keys(colProp.options)[0];
      if (firstKey) return firstKey;
    }
    return '';
  }
  return '';
};

/**
 * サブテーブルの行定義を、現在のレコードのスキーマに合わせて安全に変換する。
 * kintone の `record.set()` 要件を満たすため、テーブル定義上の全列（CALC / FILE / ルックアップコピー先含む）を初期化したうえで書き込み可能列のみ上書きする。
 * 行 ID は常に付与しない（新規行として適用する）。
 */
const buildSubtableRowsForApply = (params: {
  subtableCode: string;
  templateRows: unknown;
  currentField: FieldLike;
  formFields?: FormFieldsMap;
  readonlyCodes: Set<string>;
  lookupSources: Set<string>;
}): { ok: true; value: SubtableRowLike[] } | { ok: false } => {
  const { subtableCode, templateRows, currentField, formFields, readonlyCodes, lookupSources } =
    params;
  if (!Array.isArray(templateRows)) {
    return { ok: false };
  }

  // サブテーブル全列のスキーマをフォーム定義および現在レコード先頭行の両方から収集
  const columnTypes = new Map<string, string>();
  const sampleRowCells = new Map<string, FieldLike>();

  if (Array.isArray(currentField.value) && currentField.value.length > 0) {
    const firstRow = currentField.value[0];
    if (isPlainObject(firstRow) && isPlainObject(firstRow.value)) {
      for (const [cellCode, cell] of Object.entries(firstRow.value)) {
        if (
          Object.hasOwn(firstRow.value, cellCode) &&
          isSafeFieldCode(cellCode) &&
          isPlainObject(cell) &&
          typeof cell.type === 'string'
        ) {
          columnTypes.set(cellCode, cell.type);
          sampleRowCells.set(cellCode, cell as FieldLike);
        }
      }
    }
  }

  const subtableProp = formFields?.[subtableCode];
  if (subtableProp?.type === 'SUBTABLE' && 'fields' in subtableProp && subtableProp.fields) {
    for (const [cellCode, cellProp] of Object.entries(subtableProp.fields)) {
      if (isSafeFieldCode(cellCode)) {
        columnTypes.set(cellCode, cellProp.type);
      }
    }
  }

  const nextRows: SubtableRowLike[] = [];
  for (const rawRow of templateRows) {
    if (!isPlainObject(rawRow) || !isPlainObject(rawRow.value)) {
      continue;
    }
    const nextRowValue: Record<string, FieldLike> = {};

    // kintone の仕様上、サブテーブルの行には CALC / FILE / ルックアップコピー先含む全列が必須
    for (const [colCode, colType] of columnTypes.entries()) {
      const colProp = getSubtableFieldProperty(formFields, subtableCode, colCode);
      const sampleCell = sampleRowCells.get(colCode);
      nextRowValue[colCode] = {
        type: colType,
        value: getDefaultSubtableCellValue(colType, colProp, sampleCell),
      };
    }

    for (const [cellCode, rawCell] of Object.entries(rawRow.value)) {
      if (!Object.hasOwn(rawRow.value, cellCode) || !isSafeFieldCode(cellCode)) {
        continue;
      }
      if (readonlyCodes.has(cellCode)) {
        continue;
      }
      const targetCellType = columnTypes.get(cellCode);
      if (!targetCellType || !isTemplatableSubtableCellType(targetCellType)) {
        continue;
      }
      const sampleCell = sampleRowCells.get(cellCode);
      if (sampleCell?.disabled === true) {
        continue;
      }

      const entry: TemplateFieldEntry =
        isPlainObject(rawCell) && Object.hasOwn(rawCell, 'value')
          ? {
              type: typeof rawCell.type === 'string' ? rawCell.type : undefined,
              value: rawCell.value,
            }
          : { value: rawCell };

      if (!isTypeCompatible(entry.type, targetCellType)) {
        continue;
      }
      const colProp = getSubtableFieldProperty(formFields, subtableCode, cellCode);
      const coerced = coerceScalarOrCollectionValue(targetCellType, entry.value, colProp);
      if (!coerced.ok) {
        continue;
      }
      const nextCell: FieldLike = {
        type: targetCellType,
        value: coerced.value,
      };
      if (lookupSources.has(cellCode) && !isFieldValueEmpty(nextCell)) {
        nextCell.lookup = true;
      }
      nextRowValue[cellCode] = nextCell;
    }

    if (Object.keys(nextRowValue).length > 0) {
      nextRows.push({ value: nextRowValue });
    }
  }

  return { ok: true, value: nextRows };
};

export type ApplyTemplateParams = {
  record: RecordLike;
  payload: TemplatePayloadV1;
  scope: TargetScope;
  targetFieldCodes?: readonly string[];
  excludeFieldCodes?: readonly string[];
  overwriteMode: OverwriteMode;
  formFields?: FormFieldsMap;
  /** 対象レコードオブジェクトを直接変更する場合は true（kintone イベントハンドラ向け） */
  mutate?: boolean;
};

/**
 * テンプレートデータ（TemplatePayloadV1）を kintone レコードへ安全に適用する。
 */
export const applyTemplateToRecord = ({
  record,
  payload,
  scope,
  targetFieldCodes = [],
  excludeFieldCodes = [],
  overwriteMode,
  formFields,
  mutate = false,
}: ApplyTemplateParams): ApplyTemplateResult => {
  const targetRecord: RecordLike = mutate ? record : cloneSerializable(record);
  const targetSet = new Set(targetFieldCodes);
  const excludeSet = new Set(excludeFieldCodes);
  const readonlyCodes = collectReadonlyFieldCodes(formFields);
  const lookupSources = collectLookupSourceFieldCodes(formFields);

  const appliedFields: string[] = [];
  const skippedFields: Array<{ code: string; reason: SkipReason }> = [];

  for (const [code, entry] of Object.entries(payload.fields)) {
    if (!Object.hasOwn(payload.fields, code) || !isSafeFieldCode(code)) {
      continue;
    }

    if (scope === 'specific') {
      if (!targetSet.has(code)) {
        skippedFields.push({ code, reason: 'out-of-scope' });
        continue;
      }
    } else if (excludeSet.has(code)) {
      skippedFields.push({ code, reason: 'out-of-scope' });
      continue;
    }

    if (!Object.hasOwn(targetRecord, code)) {
      skippedFields.push({ code, reason: 'not-found' });
      continue;
    }
    const currentField = targetRecord[code];
    if (!currentField || typeof currentField.type !== 'string') {
      skippedFields.push({ code, reason: 'not-found' });
      continue;
    }
    if (
      !isTemplatableFieldType(currentField.type) ||
      readonlyCodes.has(code) ||
      currentField.disabled === true
    ) {
      skippedFields.push({ code, reason: 'readonly' });
      continue;
    }
    if (!isTypeCompatible(entry.type, currentField.type)) {
      skippedFields.push({ code, reason: 'type-mismatch' });
      continue;
    }
    if (overwriteMode === 'emptyOnly' && !isFieldValueEmpty(currentField)) {
      skippedFields.push({ code, reason: 'not-empty' });
      continue;
    }

    if (currentField.type === 'SUBTABLE') {
      const built = buildSubtableRowsForApply({
        subtableCode: code,
        templateRows: entry.value,
        currentField,
        formFields,
        readonlyCodes,
        lookupSources,
      });
      if (!built.ok) {
        skippedFields.push({ code, reason: 'invalid-value' });
        continue;
      }
      currentField.value = built.value;
      appliedFields.push(code);
      continue;
    }

    const fieldProp = formFields?.[code];
    const coerced = coerceScalarOrCollectionValue(currentField.type, entry.value, fieldProp);
    if (!coerced.ok) {
      skippedFields.push({ code, reason: 'invalid-value' });
      continue;
    }
    const wasEmpty = isFieldValueEmpty(currentField);
    currentField.value = coerced.value;
    if (lookupSources.has(code)) {
      const isNowEmpty = isFieldValueEmpty(currentField);
      if (!isNowEmpty) {
        currentField.lookup = true;
      } else if (!wasEmpty) {
        currentField.lookup = 'CLEAR';
      }
    }
    appliedFields.push(code);
  }

  return {
    record: targetRecord,
    appliedFields,
    skippedFields,
  };
};
