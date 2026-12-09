import { describe, expect, it } from 'vitest';
import {
  ArchiveManifestSchema,
  assertCompatibleFormatVersion,
  assertSafeArchiveSegment,
  CompatibleFormatVersionSchema,
  NormalizedCollectionSchemaFileSchema,
  parseFormatVersion,
  UnsafeArchivePathError,
  UnsupportedFormatVersionError,
} from './index';

describe('archive-format compatibility', () => {
  it('parseFormatVersion と assertCompatibleFormatVersion が 1.x.x を許容し 2.x.x を拒否する', () => {
    expect(parseFormatVersion('1.0.0')).toEqual({ major: 1, minor: 0, patch: 0 });
    expect(parseFormatVersion('1.3.2')).toEqual({ major: 1, minor: 3, patch: 2 });
    expect(parseFormatVersion('invalid')).toBeNull();

    expect(assertCompatibleFormatVersion('1.2.0')).toEqual({ major: 1, minor: 2, patch: 0 });
    expect(() => assertCompatibleFormatVersion('2.0.0')).toThrow(UnsupportedFormatVersionError);
    expect(CompatibleFormatVersionSchema.safeParse('1.4.0').success).toBe(true);
    expect(CompatibleFormatVersionSchema.safeParse('2.0.0').success).toBe(false);
    expect(assertSafeArchiveSegment('c001')).toBe('c001');
    expect(() => assertSafeArchiveSegment('c001/sub')).toThrow(UnsafeArchivePathError);
  });

  it('namespace 省略補完・accessScope・汎用 sourceSystem / sourceMeta / 未知フィールド保持を受理する', () => {
    const schema = NormalizedCollectionSchemaFileSchema.parse({
      formatVersion: '1.1.0',
      archiveCollectionId: 'c001',
      sourceSystem: 'csv',
      sourceCollectionId: 'customers',
      name: '顧客一覧',
      revision: null,
      fields: [{ code: 'active', label: '有効', type: 'boolean' }],
      sourceMeta: { encoding: 'utf-8' },
    });
    expect(schema.namespace).toBeNull();
    expect(schema.sourceMeta).toEqual({ encoding: 'utf-8' });

    const manifest = ArchiveManifestSchema.parse({
      formatVersion: '1.1.0',
      archiveId: 'arc_001',
      generator: { name: 'herita-kintone-exporter', version: '1.0.0' },
      createdAt: '2026-01-01T00:00:00.000Z',
      startedAt: '2026-01-01T00:00:00.000Z',
      finishedAt: '2026-01-01T00:00:01.000Z',
      timezone: 'Asia/Tokyo',
      source: {
        system: 'airtable',
        sourceSystemId: 's001',
        origin: 'https://airtable.example',
        executedBy: { id: 'u1', code: 'u1', name: 'User' },
        sourceMeta: { baseId: 'app123' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: 'tbl1',
          name: '案件',
          isRoot: true,
          accessScope: 'full',
          queryCondition: null,
          includeAttachments: false,
          startedAt: '2026-01-01T00:00:00.000Z',
          finishedAt: '2026-01-01T00:00:01.000Z',
          schemaRevision: null,
          expectedRecordCount: null,
          exportedRecordCount: 0,
          attachmentCount: 0,
          attachmentSavedCount: 0,
          attachmentFailedCount: 0,
          attachmentTotalBytes: 0,
          artifacts: {},
          status: 'complete_for_scope',
          warnings: [],
        },
      ],
      excludedCollections: [],
      warnings: [],
      knownLimitations: [],
      errors: [],
      status: 'complete_for_scope',
      futureField: 'preserved',
    });

    expect(manifest.source.namespace).toBeNull();
    expect(manifest.collections[0]?.namespace).toBeNull();
    expect(manifest.collections[0]?.accessScope).toBe('full');
    expect((manifest as Record<string, unknown>).futureField).toBe('preserved');
  });
});
