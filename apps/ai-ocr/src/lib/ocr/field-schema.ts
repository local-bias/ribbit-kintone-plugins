import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { PluginCondition } from '@/schema/plugin-config';

export const WRITABLE_OCR_FIELD_TYPES = [
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'DATE',
  'TIME',
  'DATETIME',
  'RADIO_BUTTON',
  'DROP_DOWN',
  'CHECK_BOX',
  'MULTI_SELECT',
  'LINK',
] as const;

export type WritableOcrFieldType = (typeof WRITABLE_OCR_FIELD_TYPES)[number];

const WRITABLE_SET = new Set<string>(WRITABLE_OCR_FIELD_TYPES);

export const isWritableOcrFieldType = (type: string): type is WritableOcrFieldType =>
  WRITABLE_SET.has(type);

/**
 * アプリのフォーム定義（サブテーブル内列を含む）から、ルックアップのコピー先フィールドコード集合を収集する。
 * コピー先フィールドは kintone 側で読み取り専用であり、REST API 更新に含めるとエラーになるため除外対象にする。
 */
export const collectLookupDestinationCodes = (
  properties: kintoneAPI.FieldProperties | readonly kintoneAPI.FieldProperty[]
): Set<string> => {
  const list = Array.isArray(properties)
    ? properties
    : Object.values(properties as kintoneAPI.FieldProperties);
  const destinations = new Set<string>();

  const inspect = (field: kintoneAPI.FieldProperty) => {
    if ('lookup' in field && field.lookup && typeof field.lookup === 'object') {
      const mappings = (field.lookup as { fieldMappings?: { field?: string }[] }).fieldMappings;
      if (Array.isArray(mappings)) {
        for (const mapping of mappings) {
          if (typeof mapping?.field === 'string' && mapping.field.trim() !== '') {
            destinations.add(mapping.field);
          }
        }
      }
    }
    if (field.type === 'SUBTABLE') {
      for (const col of Object.values(field.fields)) {
        inspect(col);
      }
    }
  };

  for (const field of list) {
    inspect(field);
  }
  return destinations;
};

/**
 * フィールド定義が AI-OCR による書き込み・REST 更新に対応できるか判定する。
 * - 書き込み可能型であること
 * - 自動計算式 (`expression`) が設定された文字列フィールドでないこと
 * - ルックアップ元 (`lookup`) やルックアップコピー先でないこと
 */
export const isWritableOcrFieldProperty = (
  field: kintoneAPI.FieldProperty,
  lookupDestinationCodes: ReadonlySet<string>
): boolean => {
  if (!isWritableOcrFieldType(field.type)) return false;
  if (lookupDestinationCodes.has(field.code)) return false;
  if ('lookup' in field && field.lookup) return false;
  if (
    field.type === 'SINGLE_LINE_TEXT' &&
    'expression' in field &&
    typeof field.expression === 'string' &&
    field.expression.trim() !== ''
  ) {
    return false;
  }
  return true;
};

export type OcrTargetField = {
  code: string;
  label: string;
  type: WritableOcrFieldType;
  options?: string[];
  protocol?: string;
  instruction?: string;
};

export type OcrSubtableSchemaColumn = {
  code: string;
  type: string;
  defaultValue: unknown;
};

export type OcrTargetSubtable = {
  code: string;
  label: string;
  instruction?: string;
  columns: OcrTargetField[];
  /** レコード行構築時にkintoneが要求する全列のデフォルト値マップ */
  allColumns: OcrSubtableSchemaColumn[];
};

export type OcrExtractionTarget = {
  fields: OcrTargetField[];
  subtables: OcrTargetSubtable[];
};

const extractFieldOptions = (field: kintoneAPI.FieldProperty): string[] | undefined => {
  if ('options' in field && field.options && typeof field.options === 'object') {
    const entries = Object.entries(
      field.options as Record<string, { label?: string; index?: string }>
    );
    entries.sort((a, b) => Number(a[1]?.index ?? 0) - Number(b[1]?.index ?? 0));
    return entries.map(([key]) => key);
  }
  return undefined;
};

const defaultValueForFieldType = (field: kintoneAPI.FieldProperty): unknown => {
  switch (field.type) {
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'FILE':
      return [];
    case 'RADIO_BUTTON': {
      if ('defaultValue' in field && typeof field.defaultValue === 'string' && field.defaultValue) {
        return field.defaultValue;
      }
      const opts = extractFieldOptions(field);
      return opts?.[0] ?? '';
    }
    default:
      return '';
  }
};

const toTargetField = (
  field: kintoneAPI.FieldProperty,
  lookupDestinationCodes: ReadonlySet<string>,
  instruction?: string
): OcrTargetField | null => {
  if (!isWritableOcrFieldProperty(field, lookupDestinationCodes)) return null;
  const options = extractFieldOptions(field);
  const protocol =
    'protocol' in field && typeof field.protocol === 'string' ? field.protocol : undefined;
  const trimmedInstruction = instruction?.trim() || undefined;
  return {
    code: field.code,
    label: field.label || field.code,
    type: field.type as WritableOcrFieldType,
    ...(options ? { options } : {}),
    ...(protocol ? { protocol } : {}),
    ...(trimmedInstruction ? { instruction: trimmedInstruction } : {}),
  };
};

const collectAllSubtableColumns = (
  subtable: Extract<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }>
): OcrSubtableSchemaColumn[] =>
  Object.values(subtable.fields).map((col) => ({
    code: col.code,
    type: col.type,
    defaultValue: defaultValueForFieldType(col),
  }));

/**
 * プラグイン条件とkintoneフォーム定義から、AI-OCRの抽出対象スキーマを構築する。
 */
export const buildExtractionTarget = (
  condition: PluginCondition,
  properties: kintoneAPI.FieldProperties
): OcrExtractionTarget => {
  const lookupDestinations = collectLookupDestinationCodes(properties);

  if (condition.executionMode === 'specified') {
    const fields: OcrTargetField[] = [];
    const seenFields = new Set<string>();
    for (const spec of condition.specifiedFields) {
      const code = spec.fieldCode.trim();
      if (!code || seenFields.has(code)) continue;
      const prop = properties[code];
      if (!prop) continue;
      const target = toTargetField(prop, lookupDestinations, spec.instruction);
      if (!target) continue;
      seenFields.add(code);
      fields.push(target);
    }

    const subtables: OcrTargetSubtable[] = [];
    const seenTables = new Set<string>();
    for (const specTable of condition.specifiedSubtables) {
      const tableCode = specTable.tableCode.trim();
      if (!tableCode || seenTables.has(tableCode)) continue;
      const prop = properties[tableCode];
      if (prop?.type !== 'SUBTABLE') continue;

      const columns: OcrTargetField[] = [];
      const seenCols = new Set<string>();
      for (const specCol of specTable.columns) {
        const colCode = specCol.fieldCode.trim();
        if (!colCode || seenCols.has(colCode)) continue;
        const colProp = prop.fields[colCode];
        if (!colProp) continue;
        const targetCol = toTargetField(colProp, lookupDestinations, specCol.instruction);
        if (!targetCol) continue;
        seenCols.add(colCode);
        columns.push(targetCol);
      }

      if (columns.length === 0) continue;
      seenTables.add(tableCode);
      subtables.push({
        code: prop.code,
        label: prop.label || prop.code,
        ...(specTable.instruction.trim() ? { instruction: specTable.instruction.trim() } : {}),
        columns,
        allColumns: collectAllSubtableColumns(prop),
      });
    }

    return { fields, subtables };
  }

  // 自動マッピングモード
  const excluded = new Set(condition.autoMapping.excludedFieldCodes);
  const fields: OcrTargetField[] = [];
  const subtables: OcrTargetSubtable[] = [];

  for (const prop of Object.values(properties)) {
    if (excluded.has(prop.code)) continue;

    if (prop.type === 'SUBTABLE') {
      if (!condition.autoMapping.includeSubtables) continue;
      const columns: OcrTargetField[] = [];
      for (const colProp of Object.values(prop.fields)) {
        if (excluded.has(colProp.code)) continue;
        const targetCol = toTargetField(colProp, lookupDestinations);
        if (targetCol) columns.push(targetCol);
      }
      if (columns.length > 0) {
        subtables.push({
          code: prop.code,
          label: prop.label || prop.code,
          columns,
          allColumns: collectAllSubtableColumns(prop),
        });
      }
      continue;
    }

    const target = toTargetField(prop, lookupDestinations);
    if (target) fields.push(target);
  }

  return { fields, subtables };
};
