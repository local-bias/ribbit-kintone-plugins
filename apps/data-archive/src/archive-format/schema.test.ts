import { describe, expect, it } from 'vitest';
import {
  ArchiveManifestSchema,
  assertCompatibleFormatVersion,
  CompatibleFormatVersionSchema,
  NormalizedAppSchemaFileSchema,
  parseFormatVersion,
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
  });

  it('guestSpaceId 省略補完・isAppAdmin 省略・汎用 sourceSystem / sourceMeta を受理する', () => {
    const schema = NormalizedAppSchemaFileSchema.parse({
      formatVersion: '1.1.0',
      archiveAppId: 'a001',
      sourceSystem: 'csv',
      sourceAppId: 'customers',
      name: '顧客一覧',
      revision: null,
      fields: [],
      sourceMeta: { encoding: 'utf-8' },
    });
    expect(schema.guestSpaceId).toBeNull();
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
        executedBy: { code: 'u1', name: 'User' },
        sourceMeta: { baseId: 'app123' },
      },
      rootArchiveAppId: 'a001',
      apps: [
        {
          archiveAppId: 'a001',
          sourceAppId: 'tbl1',
          appName: '案件',
          isRoot: true,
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
          includedArtifacts: {
            layout: false,
            views: false,
            appSettings: false,
            actions: false,
          },
          status: 'complete_for_scope',
          warnings: [],
        },
      ],
      excludedApps: [],
      warnings: [],
      knownLimitations: [],
      errors: [],
      status: 'complete_for_scope',
    });

    expect(manifest.source.guestSpaceId).toBeNull();
    expect(manifest.apps[0]?.guestSpaceId).toBeNull();
    expect(manifest.apps[0]?.isAppAdmin).toBeUndefined();
  });
});
