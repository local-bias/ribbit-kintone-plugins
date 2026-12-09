import { isCanonicalFieldType } from './canonical';
import { findUnsupportedFilterOps, type ParsedRelationFilterExpr } from './filter';
import {
  type ArchiveRelation,
  type NormalizedCollectionSchemaFile,
  type ParsedRelationKeyRef,
  RELATION_TYPES,
} from './schema';

const KNOWN_RELATION_TYPES = new Set<string>(RELATION_TYPES);
const SINGLE_TARGET_RELATION_TYPES = new Set<string>(['lookup', 'relatedRecords', 'action']);
const KEYED_RELATION_TYPES = new Set<string>(['reference', 'lookup']);

export const isKnownRelationType = (type: string): boolean => KNOWN_RELATION_TYPES.has(type);

const isUsableKey = (key: ParsedRelationKeyRef | undefined): boolean =>
  key !== undefined && key.kind !== '$unsupported';

const describeFilterIssues = (
  label: string,
  expr: ParsedRelationFilterExpr | null | undefined
): string[] =>
  findUnsupportedFilterOps(expr).map((op) => `${label} uses unknown filter operator "${op}".`);

export const findSchemaWriteIssues = (schema: NormalizedCollectionSchemaFile): string[] => {
  const issues: string[] = [];
  for (const field of schema.fields) {
    if (!isCanonicalFieldType(field.type)) {
      issues.push(`Field "${field.code}" has unknown type "${field.type}".`);
    }
    for (const sub of field.subtableFields ?? []) {
      if (!isCanonicalFieldType(sub.type)) {
        issues.push(`Subtable field "${field.code}.${sub.code}" has unknown type "${sub.type}".`);
      }
    }
  }
  return issues;
};

export const findRelationWriteIssues = (relation: ArchiveRelation): string[] => {
  const label = `Relation "${relation.id}"`;
  const issues: string[] = [];

  if (!KNOWN_RELATION_TYPES.has(relation.type)) {
    issues.push(`${label} has unknown type "${relation.type}".`);
    return issues;
  }

  if (KEYED_RELATION_TYPES.has(relation.type) && !relation.source.fieldCode) {
    issues.push(`${label} (${relation.type}) must declare source.fieldCode.`);
  }
  if (relation.source.subtableCode && !relation.source.fieldCode) {
    issues.push(`${label} declares source.subtableCode without source.fieldCode.`);
  }

  if (SINGLE_TARGET_RELATION_TYPES.has(relation.type) && relation.targets.length !== 1) {
    issues.push(`${label} (${relation.type}) must have exactly one target.`);
  }

  for (const [index, target] of relation.targets.entries()) {
    const targetLabel = `${label} target[${index}]`;
    if (target.status === 'included' && target.archiveCollectionId === null) {
      issues.push(`${targetLabel} is "included" but archiveCollectionId is null.`);
    }
    if (target.status !== 'included' && target.archiveCollectionId !== null) {
      issues.push(`${targetLabel} is "${target.status}" but archiveCollectionId is set.`);
    }
    if (KEYED_RELATION_TYPES.has(relation.type) && !isUsableKey(target.key)) {
      issues.push(`${targetLabel} must declare a key ({ kind: 'record_id' | 'field' }).`);
    }
  }

  if (relation.type === 'relatedRecords') {
    if (!relation.join || relation.join.length === 0) {
      issues.push(`${label} (relatedRecords) must declare at least one join condition.`);
    } else if (relation.join.some((j) => !isUsableKey(j.sourceKey) || !isUsableKey(j.targetKey))) {
      issues.push(`${label} has a join condition with an unknown key kind.`);
    }
  }

  issues.push(...describeFilterIssues(label, relation.filter));
  return issues;
};

export const findRelationCollectionIssues = (
  relation: ArchiveRelation,
  archiveCollectionIds: ReadonlySet<string>
): string[] => {
  const label = `Relation "${relation.id}"`;
  const issues: string[] = [];
  if (!archiveCollectionIds.has(relation.source.archiveCollectionId)) {
    issues.push(
      `${label} source collection "${relation.source.archiveCollectionId}" is not in the archive.`
    );
  }
  for (const [index, target] of relation.targets.entries()) {
    if (
      target.status === 'included' &&
      target.archiveCollectionId !== null &&
      !archiveCollectionIds.has(target.archiveCollectionId)
    ) {
      issues.push(
        `${label} target[${index}] collection "${target.archiveCollectionId}" is not in the archive.`
      );
    }
  }
  return issues;
};
