import { z } from 'zod';
import { ARCHIVE_FORMAT_MAJOR, parseFormatVersion } from './constants';

const COMPATIBLE_FORMAT_VERSION_RE = new RegExp(`^${ARCHIVE_FORMAT_MAJOR}\\.\\d+\\.\\d+$`);

export const CompatibleFormatVersionSchema = z
  .string()
  .regex(
    COMPATIBLE_FORMAT_VERSION_RE,
    `formatVersion must match major version ${ARCHIVE_FORMAT_MAJOR}.x.x (e.g. "1.0.0")`
  )
  .refine(
    (value) => {
      const parsed = parseFormatVersion(value);
      return parsed !== null && parsed.major === ARCHIVE_FORMAT_MAJOR;
    },
    {
      message: `formatVersion must be a valid semver string with major version ${ARCHIVE_FORMAT_MAJOR}`,
    }
  );

export const IsoDateTimeSchema = z.iso.datetime({ offset: true });

export const SourceMetaSchema = z.record(z.string(), z.unknown());
export type SourceMeta = z.infer<typeof SourceMetaSchema>;

export const ArchiveScopeStatusSchema = z.enum(['complete_for_scope', 'partial', 'failed']);
export type ArchiveScopeStatus = z.infer<typeof ArchiveScopeStatusSchema>;

export const CollectionAccessScopeSchema = z.enum(['full', 'scoped', 'unknown']);
export type CollectionAccessScope = z.infer<typeof CollectionAccessScopeSchema>;

export const CanonicalFieldTypeSchema = z.enum([
  'text',
  'multiline_text',
  'rich_text',
  'link',
  'number',
  'boolean',
  'date',
  'time',
  'datetime',
  'single_select',
  'multi_select',
  'user',
  'group',
  'reference',
  'file',
  'subtable',
  'related_list',
  'json',
  'record_id',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
]);
export type CanonicalFieldType = z.infer<typeof CanonicalFieldTypeSchema>;

export type CanonicalEntity = {
  id: string;
  name?: string | null;
  code?: string | null;
};

export type CanonicalFileRef = {
  sourceFileId?: string | null;
  name: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type CanonicalSubtableRow = {
  rowId: string;
  fields: Record<string, CanonicalFieldValue>;
};

export type CanonicalFieldValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | CanonicalEntity
  | CanonicalEntity[]
  | CanonicalFileRef[]
  | CanonicalSubtableRow[]
  | Record<string, unknown>
  | unknown[];

export type CanonicalRecordInput = {
  recordId: string;
  revision?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  creator?: CanonicalEntity | null;
  modifier?: CanonicalEntity | null;
  fields: Record<string, CanonicalFieldValue>;
  sourceRaw?: unknown;
};

export const RelationTypeSchema = z.enum(['reference', 'lookup', 'relatedRecords', 'action']);
export type RelationType = z.infer<typeof RelationTypeSchema>;

export const RelationCardinalitySchema = z.enum(['one', 'many']);
export type RelationCardinality = z.infer<typeof RelationCardinalitySchema>;

export const RelationIncludeStatusSchema = z.enum([
  'included',
  'not_included',
  'inaccessible',
  'unsupported',
]);
export type RelationIncludeStatus = z.infer<typeof RelationIncludeStatusSchema>;

export const RelationResolutionStatusSchema = z.enum([
  'resolved',
  'not_included',
  'inaccessible',
  'unsupported',
  'not_found',
  'ambiguous',
  'partial',
]);
export type RelationResolutionStatus = z.infer<typeof RelationResolutionStatusSchema>;

export const AttachmentRecordStatusSchema = z.enum(['saved', 'failed', 'skipped']);
export type AttachmentRecordStatus = z.infer<typeof AttachmentRecordStatusSchema>;

export const RelationFilterScalarSchema = z.union([z.string(), z.number(), z.boolean()]);
export type RelationFilterScalar = z.infer<typeof RelationFilterScalarSchema>;

export type RelationFilterExpr =
  | { op: 'and' | 'or'; conditions: RelationFilterExpr[] }
  | {
      op: 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte' | 'contains' | 'not_contains';
      fieldCode: string;
      value: RelationFilterScalar;
    }
  | {
      op: 'in' | 'not_in';
      fieldCode: string;
      value: RelationFilterScalar[];
    }
  | {
      op: 'is_empty' | 'is_not_empty';
      fieldCode: string;
    };

export const RelationFilterExprSchema: z.ZodType<RelationFilterExpr> = z.lazy(() =>
  z.union([
    z.looseObject({
      op: z.enum(['and', 'or']),
      conditions: z.array(RelationFilterExprSchema),
    }),
    z.looseObject({
      op: z.enum(['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'contains', 'not_contains']),
      fieldCode: z.string().min(1),
      value: RelationFilterScalarSchema,
    }),
    z.looseObject({
      op: z.enum(['in', 'not_in']),
      fieldCode: z.string().min(1),
      value: z.array(RelationFilterScalarSchema),
    }),
    z.looseObject({
      op: z.enum(['is_empty', 'is_not_empty']),
      fieldCode: z.string().min(1),
    }),
  ])
);

export const RelationSortClauseSchema = z.looseObject({
  fieldCode: z.string().min(1),
  direction: z.enum(['asc', 'desc']),
});
export type RelationSortClause = z.infer<typeof RelationSortClauseSchema>;

export const SourceFilterMetaSchema = z.looseObject({
  dialect: z.string().min(1),
  expression: z.string(),
  evaluable: z.boolean(),
  unsupportedReason: z.string().optional(),
});
export type SourceFilterMeta = z.infer<typeof SourceFilterMetaSchema>;

export const NormalizedFieldOptionSchema = z.looseObject({
  value: z.string(),
  label: z.string(),
  index: z.number().optional(),
});
export type NormalizedFieldOption = z.infer<typeof NormalizedFieldOptionSchema>;

export const NormalizedSubtableFieldSchema = z.looseObject({
  code: z.string().min(1),
  label: z.string(),
  type: CanonicalFieldTypeSchema,
  sourceType: z.string().optional(),
  required: z.boolean().optional(),
  unique: z.boolean().optional(),
  options: z.array(NormalizedFieldOptionSchema).optional(),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedSubtableField = z.infer<typeof NormalizedSubtableFieldSchema>;

export const NormalizedFieldSchema = NormalizedSubtableFieldSchema.extend({
  subtableFields: z.array(NormalizedSubtableFieldSchema).optional(),
});
export type NormalizedField = z.infer<typeof NormalizedFieldSchema>;

export const NormalizedCollectionSchemaFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  archiveCollectionId: z.string().min(1),
  sourceSystem: z.string().min(1),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string(),
  description: z.string().optional(),
  revision: z.string().nullable(),
  fields: z.array(NormalizedFieldSchema),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedCollectionSchemaFile = z.infer<typeof NormalizedCollectionSchemaFileSchema>;

export const NormalizedLayoutRowSchema = z.looseObject({
  fieldCodes: z.array(z.string().min(1)),
});
export type NormalizedLayoutRow = z.infer<typeof NormalizedLayoutRowSchema>;

export const NormalizedLayoutSectionSchema = z.discriminatedUnion('kind', [
  z.looseObject({
    kind: z.literal('row'),
    fieldCodes: z.array(z.string().min(1)),
  }),
  z.looseObject({
    kind: z.literal('group'),
    code: z.string().min(1),
    label: z.string(),
    rows: z.array(NormalizedLayoutRowSchema),
  }),
  z.looseObject({
    kind: z.literal('subtable'),
    fieldCode: z.string().min(1),
    displayFields: z.array(z.string().min(1)).optional(),
  }),
  z.looseObject({
    kind: z.literal('related_list'),
    fieldCode: z.string().min(1),
  }),
]);
export type NormalizedLayoutSection = z.infer<typeof NormalizedLayoutSectionSchema>;

export const NormalizedLayoutFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  archiveCollectionId: z.string().min(1),
  sections: z.array(NormalizedLayoutSectionSchema),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedLayoutFile = z.infer<typeof NormalizedLayoutFileSchema>;

export const NormalizedViewSchema = z.looseObject({
  id: z.string().min(1),
  name: z.string(),
  kind: z.enum(['list', 'custom']),
  isDefault: z.boolean().optional(),
  fields: z.array(z.string().min(1)),
  sort: z.array(RelationSortClauseSchema).optional(),
  filter: RelationFilterExprSchema.optional(),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedView = z.infer<typeof NormalizedViewSchema>;

export const NormalizedViewsFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  archiveCollectionId: z.string().min(1),
  views: z.array(NormalizedViewSchema),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedViewsFile = z.infer<typeof NormalizedViewsFileSchema>;

export const RelationFieldMappingSchema = z.looseObject({
  sourceFieldCode: z.string().min(1),
  targetFieldCode: z.string().min(1),
});
export type RelationFieldMapping = z.infer<typeof RelationFieldMappingSchema>;

export const ArchiveRelationSchema = z.looseObject({
  id: z.string().min(1),
  type: RelationTypeSchema,
  cardinality: RelationCardinalitySchema.optional(),
  source: z.looseObject({
    collectionId: z.string().min(1),
    fieldCode: z.string().min(1),
    subtableCode: z.string().optional(),
  }),
  target: z.looseObject({
    sourceSystemId: z.string().min(1),
    sourceCollectionId: z.string().min(1),
    namespace: z.string().nullable().optional(),
    fieldCode: z.string().optional(),
  }),
  sourceJoinFieldCode: z.string().optional(),
  targetArchiveCollectionId: z.string().nullable(),
  status: RelationIncludeStatusSchema,
  fieldMappings: z.array(RelationFieldMappingSchema).optional(),
  filter: RelationFilterExprSchema.optional(),
  sourceFilter: SourceFilterMetaSchema.optional(),
  sort: z.array(RelationSortClauseSchema).optional(),
  displayFields: z.array(z.string()).optional(),
  rawDefinition: z.unknown().optional(),
});
export type ArchiveRelation = z.infer<typeof ArchiveRelationSchema>;

export const ArchiveRelationsFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  relations: z.array(ArchiveRelationSchema),
});
export type ArchiveRelationsFile = z.infer<typeof ArchiveRelationsFileSchema>;

export const ArchiveErrorEntrySchema = z.looseObject({
  scope: z.enum(['discovery', 'collection', 'record', 'attachment', 'archive']),
  sourceCollectionId: z.string().optional(),
  archiveCollectionId: z.string().optional(),
  recordId: z.string().optional(),
  sourceFileId: z.string().optional(),
  fileName: z.string().optional(),
  code: z.string().optional(),
  message: z.string(),
});
export type ArchiveErrorEntry = z.infer<typeof ArchiveErrorEntrySchema>;

export const ArchiveCollectionManifestEntrySchema = z.looseObject({
  archiveCollectionId: z.string().min(1),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string(),
  isRoot: z.boolean().optional().default(false),
  accessScope: CollectionAccessScopeSchema.optional().default('unknown'),
  queryCondition: z.string().nullable(),
  includeAttachments: z.boolean(),
  startedAt: IsoDateTimeSchema,
  finishedAt: IsoDateTimeSchema,
  expectedRecordCount: z.number().int().nonnegative().nullable(),
  exportedRecordCount: z.number().int().nonnegative(),
  attachmentCount: z.number().int().nonnegative(),
  attachmentSavedCount: z.number().int().nonnegative(),
  attachmentFailedCount: z.number().int().nonnegative(),
  attachmentTotalBytes: z.number().int().nonnegative(),
  schemaRevision: z.string().nullable(),
  artifacts: z.record(z.string(), z.string()).optional().default({}),
  status: ArchiveScopeStatusSchema,
  warnings: z.array(z.string()),
  sourceMeta: SourceMetaSchema.optional(),
});
export type ArchiveCollectionManifestEntry = z.infer<typeof ArchiveCollectionManifestEntrySchema>;

export const ExcludedCollectionManifestEntrySchema = z.looseObject({
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string().nullable(),
  reason: z.enum(['not_selected', 'inaccessible', 'depth_limit', 'node_limit']),
  referencedBy: z.array(
    z.looseObject({
      sourceCollectionId: z.string().min(1),
      relationType: RelationTypeSchema,
      fieldCode: z.string().min(1),
    })
  ),
});
export type ExcludedCollectionManifestEntry = z.infer<typeof ExcludedCollectionManifestEntrySchema>;

export const ArchiveManifestSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  archiveId: z.string().min(1),
  generator: z.looseObject({
    name: z.string().min(1),
    version: z.string().min(1),
  }),
  createdAt: IsoDateTimeSchema,
  startedAt: IsoDateTimeSchema,
  finishedAt: IsoDateTimeSchema,
  timezone: z.string().min(1),
  source: z.looseObject({
    system: z.string().min(1),
    sourceSystemId: z.string().min(1),
    origin: z.string(),
    namespace: z.string().nullable().optional().default(null),
    executedBy: z.looseObject({
      id: z.string(),
      name: z.string(),
      code: z.string().optional(),
    }),
    sourceMeta: SourceMetaSchema.optional(),
  }),
  rootArchiveCollectionId: z.string().nullable().optional().default(null),
  collections: z.array(ArchiveCollectionManifestEntrySchema),
  excludedCollections: z.array(ExcludedCollectionManifestEntrySchema),
  status: ArchiveScopeStatusSchema,
  warnings: z.array(z.string()),
  knownLimitations: z.array(z.string()),
  errors: z.array(ArchiveErrorEntrySchema),
});
export type ArchiveManifest = z.infer<typeof ArchiveManifestSchema>;

export const ArchiveChecksumEntrySchema = z.looseObject({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().nonnegative(),
});
export type ArchiveChecksumEntry = z.infer<typeof ArchiveChecksumEntrySchema>;

export const ArchiveChecksumsFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  algorithm: z.literal('SHA-256'),
  entries: z.record(z.string(), ArchiveChecksumEntrySchema),
});
export type ArchiveChecksumsFile = z.infer<typeof ArchiveChecksumsFileSchema>;

export type ArchiveAttachmentRecordInput = {
  attachmentId: string;
  recordId: string;
  fieldCode: string;
  subtableCode: string | null;
  rowId: string | null;
  sourceFileId: string | null;
  originalName: string;
  archivePath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  status: AttachmentRecordStatus;
  errorMessage: string | null;
};
