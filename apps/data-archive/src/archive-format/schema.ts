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

export const SourceMetaSchema = z.record(z.string(), z.unknown());
export type SourceMeta = z.infer<typeof SourceMetaSchema>;

export const ArchiveScopeStatusSchema = z.enum(['complete_for_scope', 'partial', 'failed']);
export type ArchiveScopeStatus = z.infer<typeof ArchiveScopeStatusSchema>;

export const RelationTypeSchema = z.enum(['lookup', 'relatedRecords', 'appAction']);
export type RelationType = z.infer<typeof RelationTypeSchema>;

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

export const NormalizedFieldOptionSchema = z.object({
  label: z.string(),
  index: z.number().optional(),
});

export const NormalizedLookupMetaSchema = z.object({
  relatedAppId: z.string(),
  relatedAppCode: z.string().optional(),
  relatedKeyField: z.string(),
  fieldMappings: z.array(
    z.object({
      field: z.string(),
      relatedField: z.string(),
    })
  ),
  lookupPickerFields: z.array(z.string()).optional(),
  filterCond: z.string().optional(),
  sort: z.string().optional(),
});

export const NormalizedReferenceTableMetaSchema = z.object({
  relatedAppId: z.string(),
  relatedAppCode: z.string().optional(),
  conditionField: z.string(),
  relatedConditionField: z.string(),
  filterCond: z.string().optional(),
  displayFields: z.array(z.string()).optional(),
  sort: z.string().optional(),
  size: z.string().optional(),
});

export const NormalizedSubtableFieldSchema = z.object({
  code: z.string(),
  label: z.string(),
  type: z.string(),
  required: z.boolean().optional(),
  unique: z.boolean().optional(),
  options: z.array(NormalizedFieldOptionSchema).optional(),
  lookup: NormalizedLookupMetaSchema.optional(),
});
export type NormalizedSubtableField = z.infer<typeof NormalizedSubtableFieldSchema>;

export const NormalizedFieldSchema = NormalizedSubtableFieldSchema.extend({
  subtableFields: z.array(NormalizedSubtableFieldSchema).optional(),
  referenceTable: NormalizedReferenceTableMetaSchema.optional(),
});
export type NormalizedField = z.infer<typeof NormalizedFieldSchema>;

export const NormalizedAppSchemaFileSchema = z.object({
  formatVersion: CompatibleFormatVersionSchema,
  archiveAppId: z.string(),
  sourceSystem: z.string().min(1),
  sourceAppId: z.string(),
  guestSpaceId: z.string().nullable().optional().default(null),
  name: z.string(),
  description: z.string().optional(),
  revision: z.string().nullable(),
  fields: z.array(NormalizedFieldSchema),
  sourceMeta: SourceMetaSchema.optional(),
});
export type NormalizedAppSchemaFile = z.infer<typeof NormalizedAppSchemaFileSchema>;

export const ArchiveRelationSchema = z.object({
  id: z.string(),
  type: RelationTypeSchema,
  source: z.object({
    appId: z.string(),
    fieldCode: z.string(),
    subtableCode: z.string().optional(),
  }),
  target: z.object({
    sourceSystemId: z.string(),
    sourceAppId: z.string(),
    guestSpaceId: z.string().nullable().optional(),
    fieldCode: z.string().optional(),
  }),
  sourceJoinFieldCode: z.string().optional(),
  targetArchiveAppId: z.string().nullable(),
  status: RelationIncludeStatusSchema,
  filter: z.string().optional(),
  sort: z.string().optional(),
  displayFields: z.array(z.string()).optional(),
  rawDefinition: z.unknown().optional(),
});
export type ArchiveRelation = z.infer<typeof ArchiveRelationSchema>;

export const ArchiveRelationsFileSchema = z.object({
  formatVersion: CompatibleFormatVersionSchema,
  relations: z.array(ArchiveRelationSchema),
});
export type ArchiveRelationsFile = z.infer<typeof ArchiveRelationsFileSchema>;

export const ArchiveErrorEntrySchema = z.object({
  scope: z.enum(['discovery', 'app', 'record', 'attachment', 'archive']),
  sourceAppId: z.string().optional(),
  archiveAppId: z.string().optional(),
  recordId: z.string().optional(),
  fileKey: z.string().optional(),
  fileName: z.string().optional(),
  code: z.string().optional(),
  message: z.string(),
});
export type ArchiveErrorEntry = z.infer<typeof ArchiveErrorEntrySchema>;

export const ArchiveAppManifestEntrySchema = z.object({
  archiveAppId: z.string(),
  sourceAppId: z.string(),
  guestSpaceId: z.string().nullable().optional().default(null),
  appName: z.string(),
  isRoot: z.boolean(),
  isAppAdmin: z.boolean().optional(),
  queryCondition: z.string().nullable(),
  includeAttachments: z.boolean(),
  startedAt: z.string(),
  finishedAt: z.string(),
  expectedRecordCount: z.number().int().nonnegative().nullable(),
  exportedRecordCount: z.number().int().nonnegative(),
  attachmentCount: z.number().int().nonnegative(),
  attachmentSavedCount: z.number().int().nonnegative(),
  attachmentFailedCount: z.number().int().nonnegative(),
  attachmentTotalBytes: z.number().int().nonnegative(),
  schemaRevision: z.string().nullable(),
  includedArtifacts: z.object({
    layout: z.boolean(),
    views: z.boolean(),
    appSettings: z.boolean(),
    actions: z.boolean(),
  }),
  status: ArchiveScopeStatusSchema,
  warnings: z.array(z.string()),
  sourceMeta: SourceMetaSchema.optional(),
});
export type ArchiveAppManifestEntry = z.infer<typeof ArchiveAppManifestEntrySchema>;

export const ExcludedAppManifestEntrySchema = z.object({
  sourceAppId: z.string(),
  guestSpaceId: z.string().nullable().optional().default(null),
  appName: z.string().nullable(),
  reason: z.enum(['not_selected', 'inaccessible', 'depth_limit', 'node_limit']),
  referencedBy: z.array(
    z.object({
      sourceAppId: z.string(),
      relationType: RelationTypeSchema,
      fieldCode: z.string(),
    })
  ),
});
export type ExcludedAppManifestEntry = z.infer<typeof ExcludedAppManifestEntrySchema>;

export const ArchiveManifestSchema = z.object({
  formatVersion: CompatibleFormatVersionSchema,
  archiveId: z.string(),
  generator: z.object({
    name: z.string(),
    version: z.string(),
  }),
  createdAt: z.string(),
  startedAt: z.string(),
  finishedAt: z.string(),
  timezone: z.string(),
  source: z.object({
    system: z.string().min(1),
    sourceSystemId: z.string(),
    origin: z.string(),
    guestSpaceId: z.string().nullable().optional().default(null),
    executedBy: z.object({
      code: z.string(),
      name: z.string(),
    }),
    sourceMeta: SourceMetaSchema.optional(),
  }),
  rootArchiveAppId: z.string(),
  apps: z.array(ArchiveAppManifestEntrySchema),
  excludedApps: z.array(ExcludedAppManifestEntrySchema),
  status: ArchiveScopeStatusSchema,
  warnings: z.array(z.string()),
  knownLimitations: z.array(z.string()),
  errors: z.array(ArchiveErrorEntrySchema),
});
export type ArchiveManifest = z.infer<typeof ArchiveManifestSchema>;

export const ArchiveChecksumEntrySchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().nonnegative(),
});
export type ArchiveChecksumEntry = z.infer<typeof ArchiveChecksumEntrySchema>;

export const ArchiveChecksumsFileSchema = z.object({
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
  fileKey: string | null;
  originalName: string;
  archivePath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  status: AttachmentRecordStatus;
  errorMessage: string | null;
};
