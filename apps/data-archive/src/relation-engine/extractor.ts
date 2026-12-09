import type {
  NormalizedField,
  NormalizedFieldOption,
  RelationFieldMapping,
  RelationFilterExpr,
  RelationSortClause,
  RelationType,
  SourceFilterMeta,
} from '../archive-format';
import {
  mapKintoneFieldType,
  parseKintoneFilterToRelationFilter,
  parseKintoneSortToRelationSort,
} from '../archive-writer/kintone-normalizer';

const LAYOUT_ONLY_FIELD_TYPES = new Set(['GROUP', 'LABEL', 'SPACER', 'HR']);

type RawFieldProperty = {
  type?: unknown;
  code?: unknown;
  label?: unknown;
  format?: unknown;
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
  fieldMappings?: RelationFieldMapping[];
  filter?: RelationFilterExpr;
  sourceFilter?: SourceFilterMeta;
  sort?: RelationSortClause[];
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
): NormalizedFieldOption[] | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  return Object.entries(raw)
    .map(([key, opt]) => {
      const label = typeof opt?.label === 'string' && opt.label.length > 0 ? opt.label : key;
      const value = key.length > 0 ? key : label;
      return {
        value,
        label,
        ...(opt?.index !== undefined && Number.isFinite(Number(opt.index))
          ? { index: Number(opt.index) }
          : {}),
      };
    })
    .filter((opt) => opt.label.length > 0)
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
};

const extractLookupCandidate = (
  fieldCode: string,
  raw: RawFieldProperty['lookup'],
  subtableCode?: string
): ExtractedRelationCandidate | undefined => {
  if (!raw?.relatedApp) return undefined;
  const targetAppId = toStr(raw.relatedApp.app);
  const targetFieldCode = toStr(raw.relatedKeyField);
  if (!targetAppId || !targetFieldCode) return undefined;

  const fieldMappings: RelationFieldMapping[] = Array.isArray(raw.fieldMappings)
    ? raw.fieldMappings
        .map((m) => ({
          sourceFieldCode: toStr(m?.field) ?? '',
          targetFieldCode: toStr(m?.relatedField) ?? '',
        }))
        .filter((m) => m.sourceFieldCode.length > 0 && m.targetFieldCode.length > 0)
    : [];

  const parsedFilter =
    typeof raw.filterCond === 'string' ? parseKintoneFilterToRelationFilter(raw.filterCond) : {};
  const sort = typeof raw.sort === 'string' ? parseKintoneSortToRelationSort(raw.sort) : [];

  return {
    type: 'lookup',
    fieldCode,
    ...(subtableCode ? { subtableCode } : {}),
    targetAppId,
    targetFieldCode,
    ...(fieldMappings.length > 0 ? { fieldMappings } : {}),
    ...(parsedFilter.filter ? { filter: parsedFilter.filter } : {}),
    ...(parsedFilter.sourceFilter ? { sourceFilter: parsedFilter.sourceFilter } : {}),
    ...(sort.length > 0 ? { sort } : {}),
    rawDefinition: raw,
  };
};

const extractReferenceTableCandidate = (
  fieldCode: string,
  raw: RawFieldProperty['referenceTable']
): ExtractedRelationCandidate | undefined => {
  if (!raw?.relatedApp || !raw.condition) return undefined;
  const targetAppId = toStr(raw.relatedApp.app);
  const sourceJoinFieldCode = toStr(raw.condition.field);
  const targetFieldCode = toStr(raw.condition.relatedField);
  if (!targetAppId || !sourceJoinFieldCode || !targetFieldCode) return undefined;

  const parsedFilter =
    typeof raw.filterCond === 'string' ? parseKintoneFilterToRelationFilter(raw.filterCond) : {};
  const sort = typeof raw.sort === 'string' ? parseKintoneSortToRelationSort(raw.sort) : [];
  const displayFields = Array.isArray(raw.displayFields)
    ? raw.displayFields.filter((x): x is string => typeof x === 'string')
    : undefined;

  return {
    type: 'relatedRecords',
    fieldCode,
    targetAppId,
    targetFieldCode,
    sourceJoinFieldCode,
    ...(parsedFilter.filter ? { filter: parsedFilter.filter } : {}),
    ...(parsedFilter.sourceFilter ? { sourceFilter: parsedFilter.sourceFilter } : {}),
    ...(sort.length > 0 ? { sort } : {}),
    ...(displayFields && displayFields.length > 0 ? { displayFields } : {}),
    rawDefinition: raw,
  };
};

/**
 * kintone の `GET app/form/fields` の `properties` から、herita 正規化フィールド定義と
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
    const sourceType = toStr(prop.type) ?? 'UNKNOWN';
    if (LAYOUT_ONLY_FIELD_TYPES.has(sourceType)) {
      continue;
    }
    const canonicalType = mapKintoneFieldType(sourceType, toStr(prop.format));

    const lookupCandidate = extractLookupCandidate(code, prop.lookup);
    const refTableCandidate = extractReferenceTableCandidate(code, prop.referenceTable);
    const options = normalizeOptions(prop.options);

    if (lookupCandidate) {
      relationCandidates.push(lookupCandidate);
    }

    if (refTableCandidate) {
      relationCandidates.push(refTableCandidate);
    }

    let subtableFields: NormalizedField['subtableFields'];
    if (sourceType === 'SUBTABLE' && prop.fields && typeof prop.fields === 'object') {
      subtableFields = [];
      for (const [subKey, subVal] of Object.entries(prop.fields)) {
        if (!subVal || typeof subVal !== 'object') continue;
        const subProp = subVal as RawFieldProperty;
        const subCode = toStr(subProp.code) ?? subKey;
        const subLabel = typeof subProp.label === 'string' ? subProp.label : subCode;
        const subSourceType = toStr(subProp.type) ?? 'UNKNOWN';
        const subCanonicalType = mapKintoneFieldType(subSourceType, toStr(subProp.format));
        const subLookup = extractLookupCandidate(subCode, subProp.lookup, code);
        const subOptions = normalizeOptions(subProp.options);

        if (subLookup) {
          relationCandidates.push(subLookup);
        }

        subtableFields.push({
          code: subCode,
          label: subLabel,
          type: subCanonicalType,
          sourceType: subSourceType,
          ...(typeof subProp.required === 'boolean' ? { required: subProp.required } : {}),
          ...(typeof subProp.unique === 'boolean' ? { unique: subProp.unique } : {}),
          ...(subOptions ? { options: subOptions } : {}),
        });
      }
    }

    normalizedFields.push({
      code,
      label,
      type: canonicalType,
      sourceType,
      ...(typeof prop.required === 'boolean' ? { required: prop.required } : {}),
      ...(typeof prop.unique === 'boolean' ? { unique: prop.unique } : {}),
      ...(options ? { options } : {}),
      ...(subtableFields ? { subtableFields } : {}),
    });
  }

  return { normalizedFields, relationCandidates };
};

/**
 * kintone の `GET app/actions` の `actions` から、アクション参照エッジを抽出する。
 * エッジは記録するがデータ取得対象へは自動追加しない。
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
      type: 'action',
      fieldCode: toStr(def.name) ?? actionName,
      targetAppId,
      rawDefinition: raw,
    });
  }

  return results;
};
