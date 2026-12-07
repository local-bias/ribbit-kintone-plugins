import type { NormalizedField, RelationType } from '../archive-format';

type RawFieldProperty = {
  type?: unknown;
  code?: unknown;
  label?: unknown;
  required?: unknown;
  unique?: unknown;
  options?: Record<string, { label?: unknown; index?: unknown }>;
  fields?: Record<string, RawFieldProperty>;
  lookup?: {
    relatedApp?: { app?: unknown; code?: unknown };
    relatedKeyField?: unknown;
    fieldMappings?: Array<{ field?: unknown; relatedField?: unknown }>;
    lookupPickerFields?: unknown[];
    filterCond?: unknown;
    sort?: unknown;
  };
  referenceTable?: {
    relatedApp?: { app?: unknown; code?: unknown };
    condition?: { field?: unknown; relatedField?: unknown };
    filterCond?: unknown;
    displayFields?: unknown[];
    sort?: unknown;
    size?: unknown;
  };
};

type RawActionDefinition = {
  id?: unknown;
  index?: unknown;
  name?: unknown;
  destApp?: { app?: unknown; code?: unknown };
  mappings?: unknown;
  entities?: unknown;
};

export type ExtractedRelationCandidate = {
  type: RelationType;
  fieldCode: string;
  subtableCode?: string;
  targetAppId: string;
  targetFieldCode?: string;
  sourceJoinFieldCode?: string;
  filter?: string;
  sort?: string;
  displayFields?: string[];
  rawDefinition: unknown;
};

const toStr = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length > 0
    ? v
    : typeof v === 'number' && Number.isFinite(v)
      ? String(v)
      : undefined;

const normalizeOptions = (
  raw: RawFieldProperty['options']
): Array<{ label: string; index?: number }> | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  return Object.values(raw)
    .map((opt) => ({
      label: typeof opt?.label === 'string' ? opt.label : '',
      ...(opt?.index !== undefined && Number.isFinite(Number(opt.index))
        ? { index: Number(opt.index) }
        : {}),
    }))
    .filter((opt) => opt.label.length > 0)
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
};

const normalizeLookup = (raw: RawFieldProperty['lookup']) => {
  if (!raw || !raw.relatedApp) return undefined;
  const relatedAppId = toStr(raw.relatedApp.app);
  const relatedKeyField = toStr(raw.relatedKeyField);
  if (!relatedAppId || !relatedKeyField) return undefined;

  return {
    relatedAppId,
    ...(toStr(raw.relatedApp.code) ? { relatedAppCode: toStr(raw.relatedApp.code) } : {}),
    relatedKeyField,
    fieldMappings: Array.isArray(raw.fieldMappings)
      ? raw.fieldMappings
          .map((m) => ({
            field: toStr(m?.field) ?? '',
            relatedField: toStr(m?.relatedField) ?? '',
          }))
          .filter((m) => m.field.length > 0 && m.relatedField.length > 0)
      : [],
    ...(Array.isArray(raw.lookupPickerFields)
      ? {
          lookupPickerFields: raw.lookupPickerFields.filter(
            (x): x is string => typeof x === 'string'
          ),
        }
      : {}),
    ...(typeof raw.filterCond === 'string' ? { filterCond: raw.filterCond } : {}),
    ...(typeof raw.sort === 'string' ? { sort: raw.sort } : {}),
  };
};

const normalizeReferenceTable = (raw: RawFieldProperty['referenceTable']) => {
  if (!raw || !raw.relatedApp || !raw.condition) return undefined;
  const relatedAppId = toStr(raw.relatedApp.app);
  const conditionField = toStr(raw.condition.field);
  const relatedConditionField = toStr(raw.condition.relatedField);
  if (!relatedAppId || !conditionField || !relatedConditionField) return undefined;

  return {
    relatedAppId,
    ...(toStr(raw.relatedApp.code) ? { relatedAppCode: toStr(raw.relatedApp.code) } : {}),
    conditionField,
    relatedConditionField,
    ...(typeof raw.filterCond === 'string' ? { filterCond: raw.filterCond } : {}),
    ...(Array.isArray(raw.displayFields)
      ? { displayFields: raw.displayFields.filter((x): x is string => typeof x === 'string') }
      : {}),
    ...(typeof raw.sort === 'string' ? { sort: raw.sort } : {}),
    ...(toStr(raw.size) ? { size: toStr(raw.size) } : {}),
  };
};

/**
 * kintone の `GET app/form/fields` の `properties` から、正規化フィールド定義と
 * ルックアップ・関連レコード一覧の参照エッジ（サブテーブル内含む）を抽出する。
 */
export const extractFieldsAndRelations = (
  properties: Record<string, unknown>
): {
  normalizedFields: NormalizedField[];
  relationCandidates: ExtractedRelationCandidate[];
} => {
  const normalizedFields: NormalizedField[] = [];
  const relationCandidates: ExtractedRelationCandidate[] = [];

  for (const [key, value] of Object.entries(properties)) {
    if (!value || typeof value !== 'object') continue;
    const prop = value as RawFieldProperty;
    const code = toStr(prop.code) ?? key;
    const label = typeof prop.label === 'string' ? prop.label : code;
    const type = toStr(prop.type) ?? 'UNKNOWN';

    const lookup = normalizeLookup(prop.lookup);
    const referenceTable = normalizeReferenceTable(prop.referenceTable);
    const options = normalizeOptions(prop.options);

    if (lookup) {
      relationCandidates.push({
        type: 'lookup',
        fieldCode: code,
        targetAppId: lookup.relatedAppId,
        targetFieldCode: lookup.relatedKeyField,
        filter: lookup.filterCond,
        sort: lookup.sort,
        rawDefinition: prop.lookup,
      });
    }

    if (referenceTable) {
      relationCandidates.push({
        type: 'relatedRecords',
        fieldCode: code,
        targetAppId: referenceTable.relatedAppId,
        targetFieldCode: referenceTable.relatedConditionField,
        sourceJoinFieldCode: referenceTable.conditionField,
        filter: referenceTable.filterCond,
        sort: referenceTable.sort,
        displayFields: referenceTable.displayFields,
        rawDefinition: prop.referenceTable,
      });
    }

    let subtableFields: NormalizedField['subtableFields'];
    if (type === 'SUBTABLE' && prop.fields && typeof prop.fields === 'object') {
      subtableFields = [];
      for (const [subKey, subVal] of Object.entries(prop.fields)) {
        if (!subVal || typeof subVal !== 'object') continue;
        const subProp = subVal as RawFieldProperty;
        const subCode = toStr(subProp.code) ?? subKey;
        const subLabel = typeof subProp.label === 'string' ? subProp.label : subCode;
        const subType = toStr(subProp.type) ?? 'UNKNOWN';
        const subLookup = normalizeLookup(subProp.lookup);
        const subOptions = normalizeOptions(subProp.options);

        if (subLookup) {
          relationCandidates.push({
            type: 'lookup',
            fieldCode: subCode,
            subtableCode: code,
            targetAppId: subLookup.relatedAppId,
            targetFieldCode: subLookup.relatedKeyField,
            filter: subLookup.filterCond,
            sort: subLookup.sort,
            rawDefinition: subProp.lookup,
          });
        }

        subtableFields.push({
          code: subCode,
          label: subLabel,
          type: subType,
          ...(typeof subProp.required === 'boolean' ? { required: subProp.required } : {}),
          ...(typeof subProp.unique === 'boolean' ? { unique: subProp.unique } : {}),
          ...(subOptions ? { options: subOptions } : {}),
          ...(subLookup ? { lookup: subLookup } : {}),
        });
      }
    }

    normalizedFields.push({
      code,
      label,
      type,
      ...(typeof prop.required === 'boolean' ? { required: prop.required } : {}),
      ...(typeof prop.unique === 'boolean' ? { unique: prop.unique } : {}),
      ...(options ? { options } : {}),
      ...(lookup ? { lookup } : {}),
      ...(referenceTable ? { referenceTable } : {}),
      ...(subtableFields ? { subtableFields } : {}),
    });
  }

  return { normalizedFields, relationCandidates };
};

/**
 * kintone の `GET app/actions` の `actions` から、アプリアクション参照エッジを抽出する。
 * 計画書 5.3 に従い、エッジは記録するがデータ取得対象へは自動追加しない。
 */
export const extractAppActionRelations = (
  actions: Record<string, unknown> | undefined
): ExtractedRelationCandidate[] => {
  if (!actions || typeof actions !== 'object') return [];
  const results: ExtractedRelationCandidate[] = [];

  for (const [actionName, raw] of Object.entries(actions)) {
    if (!raw || typeof raw !== 'object') continue;
    const def = raw as RawActionDefinition;
    const targetAppId = toStr(def.destApp?.app);
    if (!targetAppId) continue;

    results.push({
      type: 'appAction',
      fieldCode: toStr(def.name) ?? actionName,
      targetAppId,
      rawDefinition: raw,
    });
  }

  return results;
};
