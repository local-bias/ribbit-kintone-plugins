import { z } from 'zod';
import { FieldTypeSchema } from './canonical';
import { ARCHIVE_FORMAT_ID, ARCHIVE_FORMAT_MAJOR, parseFormatVersion } from './constants';
import {
  RelationFilterExprSchema,
  RelationSortClauseSchema,
  SourceFilterMetaSchema,
  SourceQueryMetaSchema,
} from './filter';
import { fallbackEnum, openEnum } from './open-enum';

const COMPATIBLE_FORMAT_VERSION_RE = new RegExp(
  `^${ARCHIVE_FORMAT_MAJOR}\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$`
);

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

export const ARCHIVE_SCOPE_STATUSES = ['complete_for_scope', 'partial', 'failed'] as const;
export const ArchiveScopeStatusSchema = fallbackEnum(ARCHIVE_SCOPE_STATUSES, 'partial');
export type ArchiveScopeStatus = (typeof ARCHIVE_SCOPE_STATUSES)[number];

export const COLLECTION_ACCESS_SCOPES = ['full', 'scoped', 'unknown'] as const;
export const CollectionAccessScopeSchema = fallbackEnum(COLLECTION_ACCESS_SCOPES, 'unknown');
export type CollectionAccessScope = (typeof COLLECTION_ACCESS_SCOPES)[number];

export const RELATION_TYPES = ['reference', 'lookup', 'relatedRecords', 'action'] as const;
export const RelationTypeSchema = openEnum(RELATION_TYPES);
export type KnownRelationType = (typeof RELATION_TYPES)[number];
export type RelationType = z.infer<typeof RelationTypeSchema>;

export const RELATION_CARDINALITIES = ['one', 'many'] as const;
export const RelationCardinalitySchema = fallbackEnum(RELATION_CARDINALITIES, 'many');
export type RelationCardinality = (typeof RELATION_CARDINALITIES)[number];

export const RELATION_INCLUDE_STATUSES = [
  'included',
  'not_included',
  'inaccessible',
  'unsupported',
] as const;
export const RelationIncludeStatusSchema = fallbackEnum(RELATION_INCLUDE_STATUSES, 'unsupported');
export type RelationIncludeStatus = (typeof RELATION_INCLUDE_STATUSES)[number];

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

export const ATTACHMENT_RECORD_STATUSES = ['saved', 'failed', 'skipped'] as const;
export type AttachmentRecordStatus = (typeof ATTACHMENT_RECORD_STATUSES)[number];

export const ATTACHMENT_OWNER_KINDS = ['field', 'record', 'comment'] as const;
export type AttachmentOwnerKind = (typeof ATTACHMENT_OWNER_KINDS)[number];

// --- schema.json ---

export const NormalizedFieldOptionSchema = z.looseObject({
  value: z.string(),
  label: z.string(),
  index: z.number().optional(),
});
export type NormalizedFieldOption = z.infer<typeof NormalizedFieldOptionSchema>;

export const NormalizedSubtableFieldSchema = z.looseObject({
  code: z.string().min(1),
  label: z.string(),
  type: FieldTypeSchema,
  sourceType: z.string().optional(),
  required: z.boolean().optional(),
  unique: z.boolean().optional(),
  computed: z.boolean().optional(),
  options: z.array(NormalizedFieldOptionSchema).optional(),
  format: fallbackEnum(['html', 'markdown'], 'html').optional(),
  currencyCode: z.string().min(1).optional(),
  currencyFieldCode: z.string().min(1).optional(),
  scale: z.number().int().nonnegative().optional(),
  unit: z.string().optional(),
  unitPosition: fallbackEnum(['before', 'after'], 'after').optional(),
  ratingMax: z.number().int().positive().optional(),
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
  sourceSystemId: z.string().min(1).optional(),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string(),
  description: z.string().optional(),
  revision: z.string().nullable(),
  titleFieldCode: z.string().min(1).nullable().optional(),
  displayKeyFieldCode: z.string().min(1).nullable().optional(),
  fields: z.array(NormalizedFieldSchema),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedCollectionSchemaFile = z.infer<typeof NormalizedCollectionSchemaFileSchema>;

// --- layout.json ---

export const NormalizedLayoutRowSchema = z.looseObject({
  fieldCodes: z.array(z.string().min(1)),
});
export type NormalizedLayoutRow = z.infer<typeof NormalizedLayoutRowSchema>;

export const LAYOUT_SECTION_KINDS = ['row', 'group', 'subtable', 'related_list'] as const;
const KNOWN_LAYOUT_SECTION_KINDS = new Set<string>(LAYOUT_SECTION_KINDS);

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

const UnknownLayoutSectionSchema = z.looseObject({
  kind: z
    .string()
    .min(1)
    .refine((kind) => !KNOWN_LAYOUT_SECTION_KINDS.has(kind), {
      message: 'Known layout section kind has an invalid shape.',
    }),
});

const isKnownLayoutSection = (section: { kind: string }): section is NormalizedLayoutSection =>
  KNOWN_LAYOUT_SECTION_KINDS.has(section.kind);

export const NormalizedLayoutFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  archiveCollectionId: z.string().min(1),
  sections: z
    .array(z.union([NormalizedLayoutSectionSchema, UnknownLayoutSectionSchema]))
    .transform((sections) => sections.filter(isKnownLayoutSection)),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedLayoutFile = z.infer<typeof NormalizedLayoutFileSchema>;

// --- views.json ---

export const VIEW_KINDS = ['list', 'custom'] as const;

export const NormalizedViewSchema = z.looseObject({
  id: z.string().min(1),
  name: z.string(),
  kind: openEnum(VIEW_KINDS),
  isDefault: z.boolean().optional(),
  fields: z.array(z.string().min(1)),
  sort: z.array(RelationSortClauseSchema).optional(),
  filter: RelationFilterExprSchema.optional(),
  sourceFilter: SourceFilterMetaSchema.optional(),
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

// --- relations.json ---

export const RelationFieldMappingSchema = z.looseObject({
  sourceFieldCode: z.string().min(1),
  targetFieldCode: z.string().min(1),
});
export type RelationFieldMapping = z.infer<typeof RelationFieldMappingSchema>;

export type RelationKeyRef =
  | { kind: 'record_id' }
  | { kind: 'field'; fieldCode: string; subtableCode?: string };

export type UnsupportedRelationKeyRef = { kind: '$unsupported'; sourceKind: string };
export type ParsedRelationKeyRef = RelationKeyRef | UnsupportedRelationKeyRef;

const KNOWN_KEY_KINDS = new Set<string>(['record_id', 'field']);

export const RelationKeyRefSchema: z.ZodType<ParsedRelationKeyRef> = z.union([
  z.looseObject({ kind: z.literal('record_id') }),
  z.looseObject({
    kind: z.literal('field'),
    fieldCode: z.string().min(1),
    subtableCode: z.string().min(1).optional(),
  }),
  z
    .looseObject({
      kind: z
        .string()
        .min(1)
        .refine((kind) => !KNOWN_KEY_KINDS.has(kind), {
          message: 'Known key kind has an invalid shape.',
        }),
    })
    .transform(
      (ref): UnsupportedRelationKeyRef => ({ kind: '$unsupported', sourceKind: ref.kind })
    ),
]);

export const RelationTargetSchema = z.looseObject({
  sourceSystem: z.string().min(1).optional(),
  sourceSystemId: z.string().min(1),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional(),
  archiveCollectionId: z.string().min(1).nullable(),
  status: RelationIncludeStatusSchema,
  key: RelationKeyRefSchema.optional(),
});
export type RelationTarget = z.infer<typeof RelationTargetSchema>;

export const RelationJoinConditionSchema = z.looseObject({
  sourceKey: RelationKeyRefSchema,
  targetKey: RelationKeyRefSchema,
});
export type RelationJoinCondition = z.infer<typeof RelationJoinConditionSchema>;

export const ArchiveRelationSchema = z.looseObject({
  id: z.string().min(1),
  type: RelationTypeSchema,
  name: z.string().optional(),
  label: z.string().optional(),
  cardinality: RelationCardinalitySchema.optional(),
  source: z.looseObject({
    archiveCollectionId: z.string().min(1),
    fieldCode: z.string().min(1).optional(),
    subtableCode: z.string().min(1).optional(),
  }),
  targets: z.array(RelationTargetSchema).min(1),
  join: z.array(RelationJoinConditionSchema).optional(),
  fieldMappings: z.array(RelationFieldMappingSchema).optional(),
  filter: RelationFilterExprSchema.optional(),
  sourceFilter: SourceFilterMetaSchema.optional(),
  sort: z.array(RelationSortClauseSchema).optional(),
  displayFields: z.array(z.string()).optional(),
  rawDefinition: z.unknown().optional(),
});
export type ArchiveRelation = z.infer<typeof ArchiveRelationSchema>;

const KNOWN_RELATION_TYPE_SET = new Set<string>(RELATION_TYPES);

const UnrecognizedRelationSchema = z
  .looseObject({
    id: z.string().min(1),
    type: z
      .string()
      .min(1)
      .refine((type) => !KNOWN_RELATION_TYPE_SET.has(type)),
  })
  .transform(() => null);

export const ArchiveRelationsFileSchema = z.looseObject({
  formatVersion: CompatibleFormatVersionSchema,
  relations: z
    .array(z.union([ArchiveRelationSchema, UnrecognizedRelationSchema]))
    .transform((items) => items.filter((item): item is ArchiveRelation => item !== null)),
});
export type ArchiveRelationsFile = z.infer<typeof ArchiveRelationsFileSchema>;

// --- manifest.json ---

export const ARCHIVE_ERROR_SCOPES = [
  'discovery',
  'collection',
  'record',
  'attachment',
  'archive',
] as const;

export const ArchiveErrorEntrySchema = z.looseObject({
  scope: fallbackEnum(ARCHIVE_ERROR_SCOPES, 'archive'),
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
  sourceSystemId: z.string().min(1).optional(),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string(),
  isRoot: z.boolean().optional().default(false),
  accessScope: CollectionAccessScopeSchema.optional().default('unknown'),
  sourceQuery: SourceQueryMetaSchema.nullable(),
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

export const EXCLUDED_COLLECTION_REASONS = [
  'not_selected',
  'inaccessible',
  'depth_limit',
  'node_limit',
] as const;

export const ExcludedCollectionManifestEntrySchema = z.looseObject({
  sourceSystemId: z.string().min(1).optional(),
  sourceCollectionId: z.string().min(1),
  namespace: z.string().nullable().optional().default(null),
  name: z.string().nullable(),
  reason: openEnum(EXCLUDED_COLLECTION_REASONS),
  referencedBy: z.array(
    z.looseObject({
      sourceCollectionId: z.string().min(1),
      namespace: z.string().nullable().optional(),
      relationType: RelationTypeSchema,
      fieldCode: z.string().min(1).optional(),
    })
  ),
});
export type ExcludedCollectionManifestEntry = z.infer<typeof ExcludedCollectionManifestEntrySchema>;

export const ArchiveManifestSchema = z.looseObject({
  format: z.literal(ARCHIVE_FORMAT_ID).optional().default(ARCHIVE_FORMAT_ID),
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
  locale: z.string().min(1).optional(),
  source: z.looseObject({
    system: z.string().min(1),
    sourceSystemId: z.string().min(1),
    origin: z.string(),
    namespace: z.string().nullable().optional().default(null),
    executedBy: z.looseObject({
      id: z.string(),
      name: z.string(),
      code: z.string().optional(),
      email: z.string().optional(),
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

// --- checksums.json ---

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

// --- records.sqlite 入力 ---

export type ArchiveAttachmentRecordInput = {
  attachmentId: string;
  recordId: string;
  ownerKind: AttachmentOwnerKind;
  ownerId: string | null;
  fieldCode: string | null;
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
