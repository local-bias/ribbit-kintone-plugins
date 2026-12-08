import {
  ARCHIVE_FORMAT_VERSION,
  ARCHIVE_ROOT_FILES,
  type ArchiveAppManifestEntry,
  type ArchiveAttachmentRecordInput,
  type ArchiveChecksumEntry,
  ArchiveChecksumsFileSchema,
  type ArchiveErrorEntry,
  type ArchiveManifest,
  ArchiveManifestSchema,
  type ArchiveRelation,
  ArchiveRelationsFileSchema,
  type ArchiveScopeStatus,
  type ExcludedAppManifestEntry,
  formatAttachmentId,
  getArchiveAppFilePaths,
  type NormalizedAppSchemaFile,
} from '../archive-format';
import { encodeJson, encodeUtf8, sha256Hex } from './checksum';
import {
  collectAttachmentRefsFromRecords,
  type DiscoveredAttachmentRef,
  type RawKintoneRecord,
} from './field-extractor';
import { assertSafeArchivePath, buildAttachmentArchivePath } from './path-safety';
import { generateArchiveReadme } from './readme-generator';
import { buildRecordsSqlite } from './sqlite-builder';
import type { ZipStreamEntry } from './zip-writer';

export const DEFAULT_ATTACHMENT_CONCURRENCY = 3;
export const ARCHIVE_GENERATOR_NAME = 'herita-kintone-exporter';

export type ArchiveAppInput = {
  archiveAppId: string;
  sourceAppId: string;
  guestSpaceId: string | null;
  appName: string;
  isRoot: boolean;
  isAppAdmin: boolean;
  queryCondition: string | null;
  includeAttachments: boolean;
  schemaRevision: string | null;
  expectedRecordCount: number | null;
  normalizedSchema: NormalizedAppSchemaFile;
  sourceSchema: unknown;
  layout?: unknown;
  views?: unknown;
  appSettings?: unknown;
  actions?: unknown;
  warnings?: string[];
  fetchRecords: (onProgress: (fetched: number) => void) => Promise<RawKintoneRecord[]>;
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
  rootArchiveAppId: string;
  apps: readonly ArchiveAppInput[];
  relations: readonly ArchiveRelation[];
  excludedApps: readonly ExcludedAppManifestEntry[];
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
  '元の kintone のレコード・フィールド単位のアクセス権はアーカイブに自動継承されません。',
  '実行ユーザーの権限で見えないデータは API の結果から欠落し、件数照合では検出できません。',
  '複数アプリにまたがる原子的スナップショットは保証されません。',
  'カスタマイズ JS・他プラグイン・外部連携による暗黙のリレーションは自動解析対象外です。',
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

/**
 * 添付ファイルを控えめな固定並列度で取得しつつ、取得順に 1 件ずつ返すスライディングウィンドウ。
 * 同時にメモリへ保持するバイナリを常に `concurrency` 件以下に抑える。
 */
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
 * 1 パスのストリーミング ZIP エントリ列と最終マニフェストを生成する。
 * 添付ファイルのバイナリは ZIP ストリームへ書き出した直後に参照を手放すためメモリ消費が一定に保たれる。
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
    const checksums: Record<string, ArchiveChecksumEntry> = {};
    let totalPayloadBytes = 0;

    const appManifests: ArchiveAppManifestEntry[] = [];
    const errors: ArchiveErrorEntry[] = [];
    const globalWarnings: string[] = [...(params.globalWarnings ?? [])];

    const registerAndBuildEntry = async (
      archivePath: string,
      bytes: Uint8Array,
      recordChecksum = true
    ): Promise<ZipStreamEntry> => {
      const safePath = assertSafeArchivePath(archivePath);
      if (seenPaths.has(safePath)) {
        throw new Error(`Duplicate archive entry path: ${safePath}`);
      }
      seenPaths.add(safePath);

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

    for (let appIndex = 0; appIndex < params.apps.length; appIndex++) {
      if (params.signal?.aborted) {
        throw new DOMException('Export aborted', 'AbortError');
      }

      const app = params.apps[appIndex];
      if (!app) continue;
      const appStartedAt = new Date().toISOString();
      const paths = getArchiveAppFilePaths(app.archiveAppId);
      const appWarnings: string[] = [...(app.warnings ?? [])];

      for (const existingWarning of appWarnings) {
        globalWarnings.push(`[${app.appName} (ID:${app.sourceAppId})] ${existingWarning}`);
      }

      if (!app.isAppAdmin) {
        const msg = `アプリ「${app.appName}」(ID:${app.sourceAppId}) は非管理者権限で取得されたため、アクセス権によるレコード/フィールド欠落の可能性があります。`;
        appWarnings.push(msg);
        globalWarnings.push(msg);
      }

      params.onProgress?.({
        phase: 'records',
        appIndex,
        totalApps: params.apps.length,
        currentAppName: app.appName,
        recordsFetched: 0,
        recordsExpected: app.expectedRecordCount,
        attachmentsDone: 0,
        attachmentsTotal: 0,
      });

      const records = await app.fetchRecords((fetched) => {
        params.onProgress?.({
          phase: 'records',
          appIndex,
          totalApps: params.apps.length,
          currentAppName: app.appName,
          recordsFetched: fetched,
          recordsExpected: app.expectedRecordCount,
          attachmentsDone: 0,
          attachmentsTotal: 0,
        });
      });

      const countMismatch =
        app.expectedRecordCount !== null && records.length !== app.expectedRecordCount;
      if (countMismatch) {
        const diffWarning = `アプリ「${app.appName}」(ID:${app.sourceAppId}) の取得件数（${records.length}件）が事前確認時の期待件数（${app.expectedRecordCount}件）と異なります。取得中にレコードが追加・削除された可能性があります。`;
        appWarnings.push(diffWarning);
        globalWarnings.push(diffWarning);
      }

      const attachmentRefs = collectAttachmentRefsFromRecords(records);
      const attachmentRecords: ArchiveAttachmentRecordInput[] = [];
      let attachmentSavedCount = 0;
      let attachmentFailedCount = 0;
      let attachmentTotalBytes = 0;

      if (app.includeAttachments && attachmentRefs.length > 0) {
        let doneCount = 0;
        params.onProgress?.({
          phase: 'attachments',
          appIndex,
          totalApps: params.apps.length,
          currentAppName: app.appName,
          recordsFetched: records.length,
          recordsExpected: app.expectedRecordCount,
          attachmentsDone: 0,
          attachmentsTotal: attachmentRefs.length,
        });

        for await (const outcome of streamAttachmentsBounded({
          refs: attachmentRefs,
          attachmentsDir: paths.attachmentsDir,
          concurrency,
          downloadAttachment: app.downloadAttachment,
          signal: params.signal,
        })) {
          if (params.signal?.aborted) {
            throw new DOMException('Export aborted', 'AbortError');
          }

          doneCount++;
          if (outcome.bytes && outcome.sha256) {
            const safePath = assertSafeArchivePath(outcome.archivePath);
            if (seenPaths.has(safePath)) {
              throw new Error(`Duplicate archive entry path: ${safePath}`);
            }
            seenPaths.add(safePath);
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
              fileKey: outcome.ref.fileKey,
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
              sourceAppId: app.sourceAppId,
              archiveAppId: app.archiveAppId,
              recordId: outcome.ref.recordId,
              fileKey: outcome.ref.fileKey,
              fileName: outcome.ref.originalName,
              message: errMsg,
            });
            attachmentRecords.push({
              attachmentId: outcome.attachmentId,
              recordId: outcome.ref.recordId,
              fieldCode: outcome.ref.fieldCode,
              subtableCode: outcome.ref.subtableCode,
              rowId: outcome.ref.rowId,
              fileKey: outcome.ref.fileKey,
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
            appIndex,
            totalApps: params.apps.length,
            currentAppName: app.appName,
            recordsFetched: records.length,
            recordsExpected: app.expectedRecordCount,
            attachmentsDone: doneCount,
            attachmentsTotal: attachmentRefs.length,
          });
        }
      } else if (!app.includeAttachments && attachmentRefs.length > 0) {
        for (let i = 0; i < attachmentRefs.length; i++) {
          const ref = attachmentRefs[i]!;
          attachmentRecords.push({
            attachmentId: formatAttachmentId(i),
            recordId: ref.recordId,
            fieldCode: ref.fieldCode,
            subtableCode: ref.subtableCode,
            rowId: ref.rowId,
            fileKey: ref.fileKey,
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
        appIndex,
        totalApps: params.apps.length,
        currentAppName: app.appName,
        recordsFetched: records.length,
        recordsExpected: app.expectedRecordCount,
        attachmentsDone: attachmentSavedCount + attachmentFailedCount,
        attachmentsTotal: app.includeAttachments ? attachmentRefs.length : 0,
      });

      const sqliteBytes = await buildRecordsSqlite({
        archiveAppId: app.archiveAppId,
        sourceAppId: app.sourceAppId,
        appName: app.appName,
        createdAt: appStartedAt,
        records,
        attachments: attachmentRecords,
        overrideWasmBinary: params.overrideWasmBinary,
      });

      yield await registerAndBuildEntry(paths.recordsSqlite, sqliteBytes);

      params.onProgress?.({
        phase: 'metadata',
        appIndex,
        totalApps: params.apps.length,
        currentAppName: app.appName,
        recordsFetched: records.length,
        recordsExpected: app.expectedRecordCount,
        attachmentsDone: attachmentSavedCount + attachmentFailedCount,
        attachmentsTotal: app.includeAttachments ? attachmentRefs.length : 0,
      });

      yield await registerAndBuildEntry(paths.schema, encodeJson(app.normalizedSchema));
      yield await registerAndBuildEntry(paths.sourceSchema, encodeJson(app.sourceSchema));

      const includedArtifacts = {
        layout: app.layout !== undefined,
        views: app.views !== undefined,
        appSettings: app.appSettings !== undefined,
        actions: app.actions !== undefined,
      };

      if (app.layout !== undefined) {
        yield await registerAndBuildEntry(paths.layout, encodeJson(app.layout));
      }
      if (app.views !== undefined) {
        yield await registerAndBuildEntry(paths.views, encodeJson(app.views));
      }
      if (app.appSettings !== undefined) {
        yield await registerAndBuildEntry(paths.appSettings, encodeJson(app.appSettings));
      }
      if (app.actions !== undefined) {
        yield await registerAndBuildEntry(paths.actions, encodeJson(app.actions));
      }

      const appStatus: ArchiveScopeStatus =
        !app.isAppAdmin || attachmentFailedCount > 0 || countMismatch
          ? 'partial'
          : 'complete_for_scope';

      appManifests.push({
        archiveAppId: app.archiveAppId,
        sourceAppId: app.sourceAppId,
        guestSpaceId: app.guestSpaceId,
        appName: app.appName,
        isRoot: app.isRoot,
        isAppAdmin: app.isAppAdmin,
        queryCondition: app.queryCondition,
        includeAttachments: app.includeAttachments,
        startedAt: appStartedAt,
        finishedAt: new Date().toISOString(),
        expectedRecordCount: app.expectedRecordCount,
        exportedRecordCount: records.length,
        attachmentCount: attachmentRefs.length,
        attachmentSavedCount,
        attachmentFailedCount,
        attachmentTotalBytes,
        schemaRevision: app.schemaRevision,
        includedArtifacts,
        status: appStatus,
        warnings: appWarnings,
      });
    }

    params.onProgress?.({
      phase: 'finalizing',
      appIndex: params.apps.length,
      totalApps: params.apps.length,
      currentAppName: '',
      recordsFetched: 0,
      recordsExpected: null,
      attachmentsDone: 0,
      attachmentsTotal: 0,
    });

    const finishedAt = new Date().toISOString();
    const overallStatus: ArchiveScopeStatus = appManifests.every(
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
      rootArchiveAppId: params.rootArchiveAppId,
      apps: appManifests,
      excludedApps: [...params.excludedApps],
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

    // checksums.json 自身はハッシュ対象外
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
