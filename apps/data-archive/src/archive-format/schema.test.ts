import { describe, expect, it } from 'vitest';
import {
  ARCHIVE_FORMAT_ID,
  ArchiveManifestSchema,
  assertCompatibleFormatVersion,
  assertNoCaseInsensitivePathCollision,
  assertSafeArchiveSegment,
  CompatibleFormatVersionSchema,
  NormalizedCollectionSchemaFileSchema,
  normalizeDateForIndex,
  normalizeDateTimeForIndex,
  normalizeTimeForIndex,
  parseFormatVersion,
  sanitizeAttachmentFileName,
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
          sourceQuery: null,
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

    expect(manifest.format).toBe(ARCHIVE_FORMAT_ID);
    expect(manifest.source.namespace).toBeNull();
    expect(manifest.collections[0]?.namespace).toBeNull();
    expect(manifest.collections[0]?.accessScope).toBe('full');
    expect(manifest.collections[0]?.sourceQuery).toBeNull();
    expect((manifest as Record<string, unknown>).futureField).toBe('preserved');
  });

  it('日時正規化・開いた列挙・パス安全化（予約名/255B上限/NFC大小衝突）が正本仕様どおり動作する', () => {
    // datetime.ts
    expect(normalizeDateTimeForIndex('2026-05-01T09:00:00+09:00')).toBe('2026-05-01T00:00:00.000Z');
    expect(normalizeDateTimeForIndex('2026-02-30T00:00:00Z')).toBeNull();
    expect(normalizeDateTimeForIndex('2026-05-01T23:59:60Z')).toBeNull();
    expect(normalizeDateTimeForIndex('2026-05-01T09:00:00')).toBeNull();
    expect(normalizeDateForIndex('2026-02-28')).toBe('2026-02-28');
    expect(normalizeDateForIndex('2026-02-29')).toBeNull();
    expect(normalizeTimeForIndex('09:30')).toBe('09:30:00');
    expect(normalizeTimeForIndex('24:00')).toBeNull();

    // open-enum.ts: 未知のフィールド型は保持、未知のステータスは partial へ安全側フォールバック
    const futureSchema = NormalizedCollectionSchemaFileSchema.parse({
      formatVersion: '1.2.0',
      archiveCollectionId: 'c001',
      sourceSystem: 'custom',
      sourceCollectionId: '1',
      name: '将来型テスト',
      revision: null,
      fields: [{ code: 'x', label: 'X', type: 'future_widget' }],
    });
    expect(futureSchema.fields[0]?.type).toBe('future_widget');

    const futureManifest = ArchiveManifestSchema.parse({
      format: ARCHIVE_FORMAT_ID,
      formatVersion: '1.2.0',
      archiveId: 'arc_future',
      generator: { name: 'g', version: '1.0.0' },
      createdAt: '2026-01-01T00:00:00Z',
      startedAt: '2026-01-01T00:00:00Z',
      finishedAt: '2026-01-01T00:00:00Z',
      timezone: 'Asia/Tokyo',
      source: {
        system: 'custom',
        sourceSystemId: 's1',
        origin: 'https://example.com',
        executedBy: { id: 'u1', name: 'U' },
      },
      collections: [],
      excludedCollections: [],
      status: 'future_unknown_status',
      warnings: [],
      knownLimitations: [],
      errors: [],
    });
    expect(futureManifest.status).toBe('partial');

    // path-safety.ts: Windows 予約名・255 UTF-8 バイト上限・NFC/大小文字衝突
    expect(sanitizeAttachmentFileName('CON.txt')).toBe('_CON.txt');
    expect(sanitizeAttachmentFileName('nul.tar.gz')).toBe('_nul.tar.gz');
    expect(() => assertSafeArchiveSegment('あ'.repeat(90))).toThrow(UnsafeArchivePathError);
    expect(() =>
      assertNoCaseInsensitivePathCollision(['collections/c001/A.txt', 'collections/c001/a.txt'])
    ).toThrow(UnsafeArchivePathError);
  });
});
