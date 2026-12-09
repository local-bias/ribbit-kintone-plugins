import {
  ARCHIVE_FORMAT_VERSION,
  ARCHIVE_ROOT_FILES,
  type ArchiveAttachmentRecordInput,
  type ArchiveChecksumEntry,
  ArchiveChecksumsFileSchema,
  type ArchiveCollectionManifestEntry,
  type ArchiveErrorEntry,
  type ArchiveManifest,
  ArchiveManifestSchema,
  type ArchiveRelation,
  ArchiveRelationsFileSchema,
  type ArchiveScopeStatus,
  assertSafeArchivePath,
  assertSafeArchiveSegment,
  buildArtifactArchivePath,
  buildAttachmentArchivePath,
  type CanonicalRecordInput,
  type CollectionAccessScope,
  type ExcludedCollectionManifestEntry,
  formatAttachmentId,
  getArchiveCollectionFilePaths,
  type NormalizedCollectionSchemaFile,
  NormalizedCollectionSchemaFileSchema,
  type NormalizedLayoutFile,
  NormalizedLayoutFileSchema,
  type NormalizedViewsFile,
  NormalizedViewsFileSchema,
} from '../archive-format';
import { encodeJson, encodeUtf8, sha256Hex } from './checksum';
import { collectAttachmentRefsFromRecords, type DiscoveredAttachmentRef } from './field-extractor';
import { generateArchiveReadme } from './readme-generator';
import { buildRecordsSqlite } from './sqlite-builder';
import type { ZipStreamEntry } from './zip-writer';

export const DEFAULT_ATTACHMENT_CONCURRENCY = 3;
export const ARCHIVE_GENERATOR_NAME = 'herita-kintone-exporter';

export type ArchiveCollectionArtifactInput = {
  fileName?: string;
  data: unknown | Uint8Array;
};

export type ArchiveCollectionInput = {
  archiveCollectionId: string;
  sourceCollectionId: string;
  namespace: string | null;
  name: string;
  isRoot: boolean;
  accessScope: CollectionAccessScope;
  queryCondition: string | null;
  includeAttachments: boolean;
  schemaRevision: string | null;
  expectedRecordCount: number | null;
  normalizedSchema: NormalizedCollectionSchemaFile;
  sourceSchema?: unknown;
  layout?: NormalizedLayoutFile;
  views?: NormalizedViewsFile;
  artifacts?: Record<string, ArchiveCollectionArtifactInput>;
  warnings?: string[];
  sourceMeta?: Record<string, unknown>;
  fetchRecords: (onProgress: (fetched: number) => void) => Promise<CanonicalRecordInput[]>;
  downloadAttachment: (ref: DiscoveredAttachmentRef) => Promise<Uint8Array>;
};

export type ArchiveBuildProgress = {
  phase: 'records' | 'attachments' | 'sqlite' | 'metadata' | 'finalizing';
  appIndex: number;
  totalApps: number;
  currentAppName: string;
  recordsFetched: number;
  recordsExpected: number | null;
  attachmentsDone: number;
  attachmentsTotal: number;
};

export type BuildArchiveStreamParams = {
  archiveId: string;
  generator: { name: string; version: string };
  source: ArchiveManifest['source'];
  rootArchiveCollectionId: string | null;
  collections: readonly ArchiveCollectionInput[];
  relations: readonly ArchiveRelation[];
  excludedCollections: readonly ExcludedCollectionManifestEntry[];
  globalWarnings?: readonly string[];
  attachmentConcurrency?: number;
  signal?: AbortSignal;
  overrideWasmBinary?: Uint8Array;
  onProgress?: (progress: ArchiveBuildProgress) => void;
};

export type ArchiveBuildResult = {
  manifest: ArchiveManifest;
  checksumCount: number;
  totalPayloadBytes: number;
};

const KNOWN_LIMITATIONS: string[] = [
  '元の業務システムのレコード・フィールド単位のアクセス権はアーカイブに自動継承されません。',
  '実行アカウントの権限で見えないデータは API の結果から欠落し、件数照合では検出できません。',
  '複数コレクションにまたがる原子的スナップショットは保証されません。',
  'カスタマイズスクリプト・他プラグイン・外部連携による暗黙のリレーションは自動解析対象外です。',
  '電子帳簿保存法等の法定保存要件（タイムスタンプ・真正性証明）は保証対象外です。',
];

const resolveTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

type AttachmentFetchOutcome = {
  index: number;
  ref: DiscoveredAttachmentRef;
  attachmentId: string;
  archivePath: string;
  bytes: Uint8Array | null;
  sha256: string | null;
  errorMessage: string | null;
};

async function* streamAttachmentsBounded(params: {
  refs: readonly DiscoveredAttachmentRef[];
  attachmentsDir: string;
  concurrency: number;
  downloadAttachment: (ref: DiscoveredAttachmentRef) => Promise<Uint8Array>;
  signal?: AbortSignal;
}): AsyncGenerator<AttachmentFetchOutcome> {
  const { refs, attachmentsDir, concurrency, downloadAttachment, signal } = params;
  const limit = Math.max(1, Math.min(concurrency, 4));
  const queue = new Map<number, Promise<AttachmentFetchOutcome>>();
  let nextToStart = 0;

  const startOne = (index: number) => {
    const ref = refs[index]!;
    const attachmentId = formatAttachmentId(index);
    const archivePath = buildAttachmentArchivePath(attachmentsDir, attachmentId, ref.originalName);

    const task = (async (): Promise<AttachmentFetchOutcome> => {
      if (signal?.aborted) {
        return {
          index,
          ref,
          attachmentId,
          archivePath,
          bytes: null,
          sha256: null,
          errorMessage: 'Aborted by user',
        };
      }
      try {
        const bytes = await downloadAttachment(ref);
        const sha256 = await sha256Hex(bytes);
        return {
          index,
          ref,
          attachmentId,
          archivePath,
          bytes,
          sha256,
          errorMessage: null,
        };
      } catch (error) {
        return {
          index,
          ref,
          attachmentId,
          archivePath,
          bytes: null,
          sha256: null,
          errorMessage: error instanceof Error ? error.message : String(error),
        };
      }
    })();

    queue.set(index, task);
  };

  while (nextToStart < refs.length && queue.size < limit) {
    startOne(nextToStart++);
  }

  for (let nextToYield = 0; nextToYield < refs.length; nextToYield++) {
    const pending = queue.get(nextToYield);
    if (!pending) break;
    const outcome = await pending;
    queue.delete(nextToYield);

    if (!signal?.aborted && nextToStart < refs.length) {
      startOne(nextToStart++);
    }

    yield outcome;
  }
}

/**
 * 1 パスのストリーミング ZIP エントリ列と最終マニフェスト（herita v1.0.0 正本準拠）を生成する。
 */
export const createArchiveEntriesGenerator = (
  params: BuildArchiveStreamParams
): {
  entries: AsyncIterable<ZipStreamEntry>;
  getResult: () => ArchiveBuildResult | null;
} => {
  let finalResult: ArchiveBuildResult | null = null;

  async function* generate(): AsyncGenerator<ZipStreamEntry> {
    const startedAt = new Date().toISOString();
    const seenPaths = new Set<string>();
    const seenLowerPaths = new Set<string>();
    const checksums: Record<string, ArchiveChecksumEntry> = {};
    let totalPayloadBytes = 0;

    const collectionManifests: ArchiveCollectionManifestEntry[] = [];
    const errors: ArchiveErrorEntry[] = [];
    const globalWarnings: string[] = [...(params.globalWarnings ?? [])];

    const claimSafePath = (archivePath: string): string => {
      const safePath = assertSafeArchivePath(archivePath);
      const lowerPath = safePath.toLowerCase();
      if (seenPaths.has(safePath) || seenLowerPaths.has(lowerPath)) {
        throw new Error(`Duplicate archive entry path: ${safePath}`);
      }
      seenPaths.add(safePath);
      seenLowerPaths.add(lowerPath);
      return safePath;
    };

    const registerAndBuildEntry = async (
      archivePath: string,
      bytes: Uint8Array,
      recordChecksum = true
    ): Promise<ZipStreamEntry> => {
      const safePath = claimSafePath(archivePath);

      if (recordChecksum) {
        const sha256 = await sha256Hex(bytes);
        checksums[safePath] = { sha256, bytes: bytes.byteLength };
        totalPayloadBytes += bytes.byteLength;
      }

      return {
        name: safePath,
        input: bytes,
        size: bytes.byteLength,
        lastModified: new Date(),
      };
    };

    const concurrency = params.attachmentConcurrency ?? DEFAULT_ATTACHMENT_CONCURRENCY;

    for (let colIndex = 0; colIndex < params.collections.length; colIndex++) {
      if (params.signal?.aborted) {
        throw new DOMException('Export aborted', 'AbortError');
      }

      const collection = params.collections[colIndex];
      if (!collection) continue;

      assertSafeArchiveSegment(collection.archiveCollectionId);
      const colStartedAt = new Date().toISOString();
      const paths = getArchiveCollectionFilePaths(collection.archiveCollectionId);
      const colWarnings: string[] = [...(collection.warnings ?? [])];

      for (const existingWarning of colWarnings) {
        globalWarnings.push(
          `[${collection.name} (ID:${collection.sourceCollectionId})] ${existingWarning}`
        );
      }

      if (collection.accessScope === 'scoped') {
        const msg = `アプリ「${collection.name}」(ID:${collection.sourceCollectionId}) は非管理者権限で取得されたため、アクセス権によるレコード/フィールド欠落の可能性があります。`;
        colWarnings.push(msg);
        globalWarnings.push(msg);
      } else if (collection.accessScope === 'unknown') {
        const msg = `アプリ「${collection.name}」(ID:${collection.sourceCollectionId}) は権限スコープが不明なため、完全取得を断定できません。`;
        colWarnings.push(msg);
        globalWarnings.push(msg);
      }

      const normalizedSchema = NormalizedCollectionSchemaFileSchema.parse(
        collection.normalizedSchema
      );

      params.onProgress?.({
        phase: 'records',
        appIndex: colIndex,
        totalApps: params.collections.length,
        currentAppName: collection.name,
        recordsFetched: 0,
        recordsExpected: collection.expectedRecordCount,
        attachmentsDone: 0,
        attachmentsTotal: 0,
      });

      const records = await collection.fetchRecords((fetched) => {
        params.onProgress?.({
          phase: 'records',
          appIndex: colIndex,
          totalApps: params.collections.length,
          currentAppName: collection.name,
          recordsFetched: fetched,
          recordsExpected: collection.expectedRecordCount,
          attachmentsDone: 0,
          attachmentsTotal: 0,
        });
      });

      const countMismatch =
        collection.expectedRecordCount !== null &&
        records.length !== collection.expectedRecordCount;
      if (countMismatch) {
        const diffWarning = `アプリ「${collection.name}」(ID:${collection.sourceCollectionId}) の取得件数（${records.length}件）が事前確認時の期待件数（${collection.expectedRecordCount}件）と異なります。取得中にレコードが追加・削除された可能性があります。`;
        colWarnings.push(diffWarning);
        globalWarnings.push(diffWarning);
      }

      const attachmentRefs = collectAttachmentRefsFromRecords(records, normalizedSchema.fields);
      const attachmentRecords: ArchiveAttachmentRecordInput[] = [];
      let attachmentSavedCount = 0;
      let attachmentFailedCount = 0;
      let attachmentTotalBytes = 0;

      if (collection.includeAttachments && attachmentRefs.length > 0) {
        let doneCount = 0;
        params.onProgress?.({
          phase: 'attachments',
          appIndex: colIndex,
          totalApps: params.collections.length,
          currentAppName: collection.name,
          recordsFetched: records.length,
          recordsExpected: collection.expectedRecordCount,
          attachmentsDone: 0,
          attachmentsTotal: attachmentRefs.length,
        });

        for await (const outcome of streamAttachmentsBounded({
          refs: attachmentRefs,
          attachmentsDir: paths.attachmentsDir,
          concurrency,
          downloadAttachment: collection.downloadAttachment,
          signal: params.signal,
        })) {
          if (params.signal?.aborted) {
            throw new DOMException('Export aborted', 'AbortError');
          }

          doneCount++;
          if (outcome.bytes && outcome.sha256) {
            const safePath = claimSafePath(outcome.archivePath);
            checksums[safePath] = {
              sha256: outcome.sha256,
              bytes: outcome.bytes.byteLength,
            };
            totalPayloadBytes += outcome.bytes.byteLength;
            attachmentSavedCount++;
            attachmentTotalBytes += outcome.bytes.byteLength;

            attachmentRecords.push({
              attachmentId: outcome.attachmentId,
              recordId: outcome.ref.recordId,
              fieldCode: outcome.ref.fieldCode,
              subtableCode: outcome.ref.subtableCode,
              rowId: outcome.ref.rowId,
              sourceFileId: outcome.ref.sourceFileId,
              originalName: outcome.ref.originalName,
              archivePath: safePath,
              mimeType: outcome.ref.mimeType,
              sizeBytes: outcome.bytes.byteLength,
              sha256: outcome.sha256,
              status: 'saved',
              errorMessage: null,
            });

            yield {
              name: safePath,
              input: outcome.bytes,
              size: outcome.bytes.byteLength,
              lastModified: new Date(),
            };
          } else {
            attachmentFailedCount++;
            const errMsg = outcome.errorMessage ?? 'Attachment download failed';
            errors.push({
              scope: 'attachment',
              sourceCollectionId: collection.sourceCollectionId,
              archiveCollectionId: collection.archiveCollectionId,
              recordId: outcome.ref.recordId,
              sourceFileId: outcome.ref.sourceFileId,
              fileName: outcome.ref.originalName,
              message: errMsg,
            });
            attachmentRecords.push({
              attachmentId: outcome.attachmentId,
              recordId: outcome.ref.recordId,
              fieldCode: outcome.ref.fieldCode,
              subtableCode: outcome.ref.subtableCode,
              rowId: outcome.ref.rowId,
              sourceFileId: outcome.ref.sourceFileId,
              originalName: outcome.ref.originalName,
              archivePath: null,
              mimeType: outcome.ref.mimeType,
              sizeBytes: outcome.ref.sizeBytes,
              sha256: null,
              status: 'failed',
              errorMessage: errMsg,
            });
          }

          params.onProgress?.({
            phase: 'attachments',
            appIndex: colIndex,
            totalApps: params.collections.length,
            currentAppName: collection.name,
            recordsFetched: records.length,
            recordsExpected: collection.expectedRecordCount,
            attachmentsDone: doneCount,
            attachmentsTotal: attachmentRefs.length,
          });
        }
      } else if (!collection.includeAttachments && attachmentRefs.length > 0) {
        for (let i = 0; i < attachmentRefs.length; i++) {
          const ref = attachmentRefs[i]!;
          attachmentRecords.push({
            attachmentId: formatAttachmentId(i),
            recordId: ref.recordId,
            fieldCode: ref.fieldCode,
            subtableCode: ref.subtableCode,
            rowId: ref.rowId,
            sourceFileId: ref.sourceFileId,
            originalName: ref.originalName,
            archivePath: null,
            mimeType: ref.mimeType,
            sizeBytes: ref.sizeBytes,
            sha256: null,
            status: 'skipped',
            errorMessage: null,
          });
        }
      }

      params.onProgress?.({
        phase: 'sqlite',
        appIndex: colIndex,
        totalApps: params.collections.length,
        currentAppName: collection.name,
        recordsFetched: records.length,
        recordsExpected: collection.expectedRecordCount,
        attachmentsDone: attachmentSavedCount + attachmentFailedCount,
        attachmentsTotal: collection.includeAttachments ? attachmentRefs.length : 0,
      });

      const sqliteBytes = await buildRecordsSqlite({
        archiveCollectionId: collection.archiveCollectionId,
        sourceCollectionId: collection.sourceCollectionId,
        collectionName: collection.name,
        createdAt: colStartedAt,
        schemaFields: normalizedSchema.fields,
        records,
        attachments: attachmentRecords,
        overrideWasmBinary: params.overrideWasmBinary,
      });

      yield await registerAndBuildEntry(paths.recordsSqlite, sqliteBytes);

      params.onProgress?.({
        phase: 'metadata',
        appIndex: colIndex,
        totalApps: params.collections.length,
        currentAppName: collection.name,
        recordsFetched: records.length,
        recordsExpected: collection.expectedRecordCount,
        attachmentsDone: attachmentSavedCount + attachmentFailedCount,
        attachmentsTotal: collection.includeAttachments ? attachmentRefs.length : 0,
      });

      yield await registerAndBuildEntry(paths.schema, encodeJson(normalizedSchema));
      if (collection.sourceSchema !== undefined) {
        yield await registerAndBuildEntry(paths.sourceSchema, encodeJson(collection.sourceSchema));
      }

      const artifactsMap: Record<string, string> = {};

      if (collection.layout !== undefined) {
        const parsedLayout = NormalizedLayoutFileSchema.parse(collection.layout);
        yield await registerAndBuildEntry(paths.layout, encodeJson(parsedLayout));
        artifactsMap.layout = paths.layout;
      }
      if (collection.views !== undefined) {
        const parsedViews = NormalizedViewsFileSchema.parse(collection.views);
        yield await registerAndBuildEntry(paths.views, encodeJson(parsedViews));
        artifactsMap.views = paths.views;
      }
      if (collection.artifacts) {
        for (const [key, artifact] of Object.entries(collection.artifacts)) {
          if (Object.hasOwn(artifactsMap, key)) {
            throw new Error(
              `Duplicate collection artifact key "${key}" for collection "${collection.archiveCollectionId}".`
            );
          }
          const isBinary = artifact.data instanceof Uint8Array;
          const fileName = artifact.fileName ?? `${key}${isBinary ? '.bin' : '.json'}`;
          const artifactPath = buildArtifactArchivePath(paths.artifactsDir, fileName);
          const bytes = isBinary ? artifact.data : encodeJson(artifact.data);
          yield await registerAndBuildEntry(artifactPath, bytes as Uint8Array);
          artifactsMap[key] = artifactPath;
        }
      }

      const colStatus: ArchiveScopeStatus =
        collection.accessScope !== 'full' || attachmentFailedCount > 0 || countMismatch
          ? 'partial'
          : 'complete_for_scope';

      collectionManifests.push({
        archiveCollectionId: collection.archiveCollectionId,
        sourceCollectionId: collection.sourceCollectionId,
        namespace: collection.namespace,
        name: collection.name,
        isRoot: collection.isRoot,
        accessScope: collection.accessScope,
        queryCondition: collection.queryCondition,
        includeAttachments: collection.includeAttachments,
        startedAt: colStartedAt,
        finishedAt: new Date().toISOString(),
        expectedRecordCount: collection.expectedRecordCount,
        exportedRecordCount: records.length,
        attachmentCount: attachmentRefs.length,
        attachmentSavedCount,
        attachmentFailedCount,
        attachmentTotalBytes,
        schemaRevision: collection.schemaRevision,
        artifacts: artifactsMap,
        status: colStatus,
        warnings: colWarnings,
        ...(collection.sourceMeta ? { sourceMeta: collection.sourceMeta } : {}),
      });
    }

    params.onProgress?.({
      phase: 'finalizing',
      appIndex: params.collections.length,
      totalApps: params.collections.length,
      currentAppName: '',
      recordsFetched: 0,
      recordsExpected: null,
      attachmentsDone: 0,
      attachmentsTotal: 0,
    });

    const finishedAt = new Date().toISOString();
    const overallStatus: ArchiveScopeStatus = collectionManifests.every(
      (entry) => entry.status === 'complete_for_scope'
    )
      ? 'complete_for_scope'
      : 'partial';

    const manifest = ArchiveManifestSchema.parse({
      formatVersion: ARCHIVE_FORMAT_VERSION,
      archiveId: params.archiveId,
      generator: params.generator,
      createdAt: finishedAt,
      startedAt,
      finishedAt,
      timezone: resolveTimezone(),
      source: params.source,
      rootArchiveCollectionId: params.rootArchiveCollectionId,
      collections: collectionManifests,
      excludedCollections: [...params.excludedCollections],
      status: overallStatus,
      warnings: globalWarnings,
      knownLimitations: KNOWN_LIMITATIONS,
      errors,
    });

    const relationsFile = ArchiveRelationsFileSchema.parse({
      formatVersion: ARCHIVE_FORMAT_VERSION,
      relations: [...params.relations],
    });

    yield await registerAndBuildEntry(ARCHIVE_ROOT_FILES.manifest, encodeJson(manifest));
    yield await registerAndBuildEntry(ARCHIVE_ROOT_FILES.relations, encodeJson(relationsFile));
    yield await registerAndBuildEntry(
      ARCHIVE_ROOT_FILES.readme,
      encodeUtf8(generateArchiveReadme(manifest))
    );

    const checksumsFile = ArchiveChecksumsFileSchema.parse({
      formatVersion: ARCHIVE_FORMAT_VERSION,
      algorithm: 'SHA-256',
      entries: checksums,
    });

    yield await registerAndBuildEntry(
      ARCHIVE_ROOT_FILES.checksums,
      encodeJson(checksumsFile),
      false
    );

    finalResult = {
      manifest,
      checksumCount: Object.keys(checksums).length,
      totalPayloadBytes,
    };
  }

  return {
    entries: generate(),
    getResult: () => finalResult,
  };
};
