import type {
  CanonicalFieldType,
  KnownRelationType,
  NormalizedField,
  NormalizedFieldOption,
  RelationFieldMapping,
  RelationFilterExpr,
  RelationSortClause,
  SourceFilterMeta,
} from '@herita/archive-format';
import {
  KINTONE_RECORD_ID_FIELD,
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
  protocol?: unknown;
  required?: unknown;
  unique?: unknown;
  autoCalc?: unknown;
  displayScale?: unknown;
  unit?: unknown;
  unitPosition?: unknown;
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
  type: KnownRelationType;
  /** `lookup` / `relatedRecords` 等のフィールド由来リレーションで指定。`action` 等は省略し `name` を用いる */
  fieldCode?: string;
  /** 親側に仮想フィールドを持たないリレーション（`action` 等）の表示・識別名 */
  name?: string;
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
  const options = Object.entries(raw)
    .map(([key, opt]) => {
      const label = typeof opt?.label === 'string' && opt.label.length > 0 ? opt.label : key;
      return {
        value: label,
        label,
        ...(opt?.index !== undefined && Number.isFinite(Number(opt.index))
          ? { index: Number(opt.index) }
          : {}),
      };
    })
    .filter((opt) => opt.label.length > 0)
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return options.length > 0 ? options : undefined;
};

const extractNumericDisplay = (prop: RawFieldProperty) => {
  const scale = Number(prop.displayScale);
  const unit = typeof prop.unit === 'string' && prop.unit.length > 0 ? prop.unit : undefined;
  const unitPosition: 'before' | 'after' = prop.unitPosition === 'BEFORE' ? 'before' : 'after';
  return {
    ...(typeof prop.displayScale === 'string' &&
    prop.displayScale !== '' &&
    Number.isInteger(scale) &&
    scale >= 0
      ? { scale }
      : {}),
    ...(unit ? { unit, unitPosition } : {}),
  };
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

const resolveKintonePropertyType = (
  prop: RawFieldProperty,
  sourceType: string
): CanonicalFieldType => {
  if (prop.lookup && typeof prop.lookup === 'object') {
    return 'reference';
  }
  return mapKintoneFieldType(sourceType, {
    format: toStr(prop.format),
    protocol: toStr(prop.protocol),
  });
};

/**
 * kintone の `GET app/form/fields` の `properties` から、herita 正規化フィールド定義・
 * `displayKeyFieldCode`（レコード番号）およびルックアップ・関連レコード一覧の参照エッジを抽出する。
 */
export const extractFieldsAndRelations = (
  properties: Record<string, unknown>
): {
  normalizedFields: NormalizedField[];
  displayKeyFieldCode: string | null;
  relationCandidates: ExtractedRelationCandidate[];
} => {
  const normalizedFields: NormalizedField[] = [];
  const relationCandidates: ExtractedRelationCandidate[] = [];
  let displayKeyFieldCode: string | null = null;

  for (const [key, value] of Object.entries(properties)) {
    if (!value || typeof value !== 'object') continue;
    const prop = value as RawFieldProperty;
    const code = toStr(prop.code) ?? key;
    const label = typeof prop.label === 'string' && prop.label.length > 0 ? prop.label : code;
    const sourceType = toStr(prop.type) ?? 'UNKNOWN';
    if (LAYOUT_ONLY_FIELD_TYPES.has(sourceType)) {
      continue;
    }
    const canonicalType = resolveKintonePropertyType(prop, sourceType);
    const isComputed = sourceType === 'CALC' || prop.autoCalc === true;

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
        const subLabel =
          typeof subProp.label === 'string' && subProp.label.length > 0 ? subProp.label : subCode;
        const subSourceType = toStr(subProp.type) ?? 'UNKNOWN';
        const subCanonicalType = resolveKintonePropertyType(subProp, subSourceType);
        const subComputed = subSourceType === 'CALC' || subProp.autoCalc === true;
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
          ...(subProp.required === true ? { required: true } : {}),
          ...(subProp.unique === true ? { unique: true } : {}),
          ...(subComputed ? { computed: true } : {}),
          ...(subOptions ? { options: subOptions } : {}),
          ...(subCanonicalType === 'number' ? extractNumericDisplay(subProp) : {}),
        });
      }
    }

    if (sourceType === 'RECORD_NUMBER') {
      displayKeyFieldCode = code;
    }

    normalizedFields.push({
      code,
      label,
      type: canonicalType,
      sourceType,
      ...(prop.required === true ? { required: true } : {}),
      ...(prop.unique === true ? { unique: true } : {}),
      ...(isComputed ? { computed: true } : {}),
      ...(options ? { options } : {}),
      ...(canonicalType === 'number' ? extractNumericDisplay(prop) : {}),
      ...(subtableFields ? { subtableFields } : {}),
    });
  }

  const hasRecordId = normalizedFields.some((f) => f.type === 'record_id');
  const finalFields = hasRecordId
    ? normalizedFields
    : [KINTONE_RECORD_ID_FIELD, ...normalizedFields];

  return { normalizedFields: finalFields, displayKeyFieldCode, relationCandidates };
};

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

    const actionLabel = toStr(def.name) ?? toStr(actionName);
    results.push({
      type: 'action',
      ...(actionLabel ? { name: actionLabel } : {}),
      targetAppId,
      rawDefinition: raw,
    });
  }

  return results;
};
