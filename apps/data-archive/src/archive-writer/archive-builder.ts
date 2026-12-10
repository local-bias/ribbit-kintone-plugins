import {
  buildRecordsSqlite,
  collectAttachmentRefsFromRecords,
  type DiscoveredAttachmentRef,
  encodeJson,
  encodeUtf8,
  sha256Hex,
} from '@herita/archive-core';
import {
  ARCHIVE_FORMAT_ID,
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
  ATTACHMENT_SHARD_THRESHOLD,
  assertSafeArchivePath,
  assertSafeArchiveSegment,
  buildArtifactArchivePath,
  buildAttachmentArchivePath,
  type CanonicalFieldValue,
  type CanonicalFileRef,
  type CanonicalRecordInput,
  type CanonicalSubtableRow,
  type CollectionAccessScope,
  type ExcludedCollectionManifestEntry,
  findRelationCollectionIssues,
  findRelationWriteIssues,
  findSchemaWriteIssues,
  findUnsupportedFilterOps,
  formatAttachmentId,
  getArchiveCollectionFilePaths,
  isKnownRelationType,
  type NormalizedCollectionSchemaFile,
  NormalizedCollectionSchemaFileSchema,
  type NormalizedField,
  type NormalizedLayoutFile,
  NormalizedLayoutFileSchema,
  type NormalizedViewsFile,
  NormalizedViewsFileSchema,
  resolveFieldType,
  type SourceQueryMeta,
  VIEW_KINDS,
} from '@herita/archive-format';
import { generateArchiveReadme } from './readme-generator';
import type { ZipStreamEntry } from './zip-writer';

export const DEFAULT_ATTACHMENT_CONCURRENCY = 3;
export const ARCHIVE_GENERATOR_NAME = 'herita-kintone-exporter';

export type ArchiveCollectionArtifactInput = {
  fileName?: string;
  data: unknown | Uint8Array;
};

export type ArchiveCollectionInput = {
  archiveCollectionId: string;
  sourceSystemId?: string;
  sourceCollectionId: string;
  namespace: string | null;
  name: string;
  isRoot: boolean;
  accessScope: CollectionAccessScope;
  sourceQuery: SourceQueryMeta | null;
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
  timezone?: string;
  locale?: string;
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

const KNOWN_VIEW_KINDS = new Set<string>(VIEW_KINDS);
const MAX_REPORTED_RECORD_ID_MISMATCHES = 5;

const throwIfIssues = (context: string, issues: readonly string[]): void => {
  if (issues.length > 0) {
    throw new Error(`Invalid archive input (${context}): ${issues.join(' ')}`);
  }
};

const findRecordIdFieldMismatches = (
  records: readonly CanonicalRecordInput[],
  schema: NormalizedCollectionSchemaFile
): string[] => {
  const codes = schema.fields.filter((f) => f.type === 'record_id').map((f) => f.code);
  if (codes.length === 0) return [];
  const issues: string[] = [];
  for (const record of records) {
    for (const code of codes) {
      const value = record.fields[code];
      if (value === null || value === undefined) continue;
      if (typeof value === 'string' || typeof value === 'number') {
        if (String(value) === record.recordId) continue;
      }
      issues.push(
        `Record "${record.recordId}" has record_id field "${code}" whose value differs from the primary key.`
      );
      if (issues.length >= MAX_REPORTED_RECORD_ID_MISMATCHES) return issues;
    }
  }
  return issues;
};

const assertWritableViews = (
  archiveCollectionId: string,
  parsedViews: NormalizedViewsFile
): void => {
  const context = `collection ${archiveCollectionId}`;
  const issues: string[] = [];
  for (const view of parsedViews.views) {
    if (!KNOWN_VIEW_KINDS.has(view.kind)) {
      issues.push(`View "${view.id}" has unknown kind "${view.kind}".`);
    }
    for (const op of findUnsupportedFilterOps(view.filter)) {
      issues.push(`View "${view.id}" uses unknown filter operator "${op}".`);
    }
  }
  throwIfIssues(context, issues);
};

const resolveTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

const resolveLocale = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || undefined;
  } catch {
    return undefined;
  }
};

const attachIdsToFileList = (value: unknown, queue: string[] | undefined): CanonicalFieldValue => {
  if (!Array.isArray(value) || !queue || queue.length === 0) {
    return value as CanonicalFieldValue;
  }
  return value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    const file = item as CanonicalFileRef;
    const hasSource = typeof file.sourceFileId === 'string' && file.sourceFileId.length > 0;
    const hasExternal = typeof file.externalUrl === 'string' && file.externalUrl.length > 0;
    if (!hasSource && !hasExternal) return item;
    const attId = queue.shift();
    if (!attId) return item;
    return { ...file, attachmentId: attId };
  }) as CanonicalFileRef[];
};

/**
 * 採番済みの `attachmentId` をレコード内の `file` 型フィールド・レコード添付・本文添付・コメント添付へ
 * 元の入力を破壊せず紐付ける。これにより `fields_json` / 本文参照と `attachments` テーブルの 1 対 1 結合を保証する。
 */
const bindAttachmentIdsToRecords = (
  records: readonly CanonicalRecordInput[],
  schemaFields: readonly NormalizedField[],
  attachments: readonly ArchiveAttachmentRecordInput[]
): CanonicalRecordInput[] => {
  if (attachments.length === 0) return [...records];

  const fileFieldCodes = new Set<string>();
  const subtableFileFields = new Map<string, Set<string>>();
  for (const f of schemaFields) {
    const t = resolveFieldType(f.type);
    if (t === 'file') {
      fileFieldCodes.add(f.code);
    } else if (t === 'subtable' && f.subtableFields) {
      const sub = new Set(
        f.subtableFields.filter((sf) => resolveFieldType(sf.type) === 'file').map((sf) => sf.code)
      );
      if (sub.size > 0) subtableFileFields.set(f.code, sub);
    }
  }

  const fieldQueues = new Map<string, string[]>();
  const recordQueues = new Map<string, string[]>();
  const bodyQueues = new Map<string, string[]>();
  const commentQueues = new Map<string, string[]>();

  const makeFieldKey = (
    recordId: string,
    fieldCode: string,
    subtableCode: string | null,
    rowId: string | null
  ) => `${recordId}\0${fieldCode}\0${subtableCode ?? ''}\0${rowId ?? ''}`;
  const makeCommentKey = (recordId: string, commentId: string) => `${recordId}\0${commentId}`;
  const pushQueue = (map: Map<string, string[]>, key: string, id: string) => {
    const list = map.get(key) ?? [];
    list.push(id);
    map.set(key, list);
  };

  for (const att of attachments) {
    if (att.ownerKind === 'field' && att.fieldCode) {
      pushQueue(
        fieldQueues,
        makeFieldKey(att.recordId, att.fieldCode, att.subtableCode, att.rowId),
        att.attachmentId
      );
    } else if (att.ownerKind === 'record') {
      pushQueue(recordQueues, att.recordId, att.attachmentId);
    } else if (att.ownerKind === 'body') {
      pushQueue(bodyQueues, att.recordId, att.attachmentId);
    } else if (att.ownerKind === 'comment' && att.ownerId) {
      pushQueue(commentQueues, makeCommentKey(att.recordId, att.ownerId), att.attachmentId);
    }
  }

  return records.map((record) => {
    let changed = false;
    let nextFields = record.fields;
    if (fileFieldCodes.size > 0 || subtableFileFields.size > 0) {
      const copiedFields: Record<string, CanonicalFieldValue> = { ...record.fields };
      let fieldsChanged = false;
      for (const [fieldCode, value] of Object.entries(record.fields)) {
        if (fileFieldCodes.has(fieldCode)) {
          const queue = fieldQueues.get(makeFieldKey(record.recordId, fieldCode, null, null));
          if (queue && queue.length > 0) {
            copiedFields[fieldCode] = attachIdsToFileList(value, queue);
            fieldsChanged = true;
          }
          continue;
        }
        const subFiles = subtableFileFields.get(fieldCode);
        if (!subFiles || !Array.isArray(value)) continue;
        let subChanged = false;
        const nextRows = value.map((rawRow, rowIndex) => {
          if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) return rawRow;
          const subRow = rawRow as CanonicalSubtableRow;
          if (!subRow.fields || typeof subRow.fields !== 'object') return rawRow;
          const rowId =
            typeof subRow.rowId === 'string' && subRow.rowId.length > 0
              ? subRow.rowId
              : String(rowIndex + 1);
          let rowChanged = false;
          const nextRowFields: Record<string, CanonicalFieldValue> = { ...subRow.fields };
          for (const [subFieldCode, subVal] of Object.entries(subRow.fields)) {
            if (!subFiles.has(subFieldCode)) continue;
            const queue = fieldQueues.get(
              makeFieldKey(record.recordId, subFieldCode, fieldCode, rowId)
            );
            if (queue && queue.length > 0) {
              nextRowFields[subFieldCode] = attachIdsToFileList(subVal, queue);
              rowChanged = true;
            }
          }
          if (!rowChanged) return rawRow;
          subChanged = true;
          return { ...subRow, fields: nextRowFields };
        });
        if (subChanged) {
          copiedFields[fieldCode] = nextRows as CanonicalSubtableRow[];
          fieldsChanged = true;
        }
      }
      if (fieldsChanged) {
        nextFields = copiedFields;
        changed = true;
      }
    }

    let nextRecordAttachments = record.attachments;
    const recQueue = recordQueues.get(record.recordId);
    if (record.attachments && recQueue && recQueue.length > 0) {
      nextRecordAttachments = attachIdsToFileList(
        record.attachments,
        recQueue
      ) as CanonicalFileRef[];
      changed = true;
    }

    let nextBody = record.body;
    const bodyQueue = bodyQueues.get(record.recordId);
    if (record.body?.attachments && bodyQueue && bodyQueue.length > 0) {
      nextBody = {
        ...record.body,
        attachments: attachIdsToFileList(record.body.attachments, bodyQueue) as CanonicalFileRef[],
      };
      changed = true;
    }

    let nextComments = record.comments;
    if (record.comments && record.comments.length > 0) {
      let commentsChanged = false;
      const mapped = record.comments.map((comment) => {
        const cQueue = commentQueues.get(makeCommentKey(record.recordId, comment.commentId));
        if (!comment.attachments || !cQueue || cQueue.length === 0) return comment;
        commentsChanged = true;
        return {
          ...comment,
          attachments: attachIdsToFileList(comment.attachments, cQueue) as CanonicalFileRef[],
        };
      });
      if (commentsChanged) {
        nextComments = mapped;
        changed = true;
      }
    }

    if (!changed) return record;
    return {
      ...record,
      fields: nextFields,
      ...(nextRecordAttachments !== undefined ? { attachments: nextRecordAttachments } : {}),
      ...(nextBody !== undefined ? { body: nextBody } : {}),
      ...(nextComments !== undefined ? { comments: nextComments } : {}),
    };
  });
};

type AttachmentFetchOutcome = {
  index: number;
  ref: DiscoveredAttachmentRef;
  attachmentId: string;
  archivePath: string;
  isExternal: boolean;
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
  const shardAttachments = refs.length >= ATTACHMENT_SHARD_THRESHOLD;
  const queue = new Map<number, Promise<AttachmentFetchOutcome>>();
  let nextToStart = 0;

  const startOne = (index: number) => {
    const ref = refs[index]!;
    const attachmentId = formatAttachmentId(index);
    const isExternal = !ref.sourceFileId && Boolean(ref.externalUrl);
    const archivePath = isExternal
      ? ''
      : buildAttachmentArchivePath(attachmentsDir, attachmentId, ref.originalName, {
          shard: shardAttachments,
        });

    const task = (async (): Promise<AttachmentFetchOutcome> => {
      if (isExternal) {
        return {
          index,
          ref,
          attachmentId,
          archivePath: '',
          isExternal: true,
          bytes: null,
          sha256: null,
          errorMessage: null,
        };
      }
      if (signal?.aborted) {
        return {
          index,
          ref,
          attachmentId,
          archivePath,
          isExternal: false,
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
          isExternal: false,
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
          isExternal: false,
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
 * 1 パスのストリーミング ZIP エントリ列と最終マニフェスト（herita v1.1.0 正本準拠）を生成する。
 */
export const createArchiveEntriesGenerator = (
  params: BuildArchiveStreamParams
): {
  entries: AsyncIterable<ZipStreamEntry>;
  getResult: () => ArchiveBuildResult | null;
} => {
  let finalResult: ArchiveBuildResult | null = null;

  async function* generate(): AsyncGenerator<ZipStreamEntry> {
    // 書き込み側の義務を出力・API呼び出し前に一括事前検証（不正スキーマ・レイアウト・ビュー・リレーション・ID重複は即座に拒否）
    const archiveCollectionIds = new Set<string>();
    const seenCollectionLowerIds = new Set<string>();
    const validatedCollections: Array<{
      collection: ArchiveCollectionInput;
      normalizedSchema: NormalizedCollectionSchemaFile;
      parsedLayout?: NormalizedLayoutFile;
      parsedViews?: NormalizedViewsFile;
    }> = [];

    for (const collection of params.collections) {
      assertSafeArchiveSegment(collection.archiveCollectionId);
      const lowerColId = collection.archiveCollectionId.normalize('NFC').toLowerCase();
      if (
        archiveCollectionIds.has(collection.archiveCollectionId) ||
        seenCollectionLowerIds.has(lowerColId)
      ) {
        throw new Error(
          `Duplicate archiveCollectionId in archive input: ${collection.archiveCollectionId}`
        );
      }
      archiveCollectionIds.add(collection.archiveCollectionId);
      seenCollectionLowerIds.add(lowerColId);

      const normalizedSchema = NormalizedCollectionSchemaFileSchema.parse({
        ...collection.normalizedSchema,
        sourceSystemId:
          collection.normalizedSchema.sourceSystemId ??
          collection.sourceSystemId ??
          params.source.sourceSystemId,
      });
      throwIfIssues(
        `collection ${collection.archiveCollectionId}`,
        findSchemaWriteIssues(normalizedSchema)
      );

      let parsedLayout: NormalizedLayoutFile | undefined;
      if (collection.layout !== undefined) {
        parsedLayout = NormalizedLayoutFileSchema.parse(collection.layout);
        if (parsedLayout.sections.length !== collection.layout.sections.length) {
          throw new Error(
            `Invalid archive input (collection ${collection.archiveCollectionId}): layout contains unknown section kinds.`
          );
        }
      }

      let parsedViews: NormalizedViewsFile | undefined;
      if (collection.views !== undefined) {
        parsedViews = NormalizedViewsFileSchema.parse(collection.views);
        assertWritableViews(collection.archiveCollectionId, parsedViews);
      }

      validatedCollections.push({
        collection,
        normalizedSchema,
        ...(parsedLayout !== undefined ? { parsedLayout } : {}),
        ...(parsedViews !== undefined ? { parsedViews } : {}),
      });
    }

    throwIfIssues(
      'relations.json',
      params.relations
        .filter((relation) => !isKnownRelationType(relation.type))
        .map((relation) => `Relation "${relation.id}" has unknown type "${relation.type}".`)
    );
    const relationsFile = ArchiveRelationsFileSchema.parse({
      formatVersion: ARCHIVE_FORMAT_VERSION,
      relations: [...params.relations],
    });
    throwIfIssues('relations.json', [
      ...relationsFile.relations.flatMap(findRelationWriteIssues),
      ...relationsFile.relations.flatMap((relation) =>
        findRelationCollectionIssues(relation, archiveCollectionIds)
      ),
    ]);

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
      const lowerPath = safePath.normalize('NFC').toLowerCase();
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

    for (let colIndex = 0; colIndex < validatedCollections.length; colIndex++) {
      if (params.signal?.aborted) {
        throw new DOMException('Export aborted', 'AbortError');
      }

      const validated = validatedCollections[colIndex];
      if (!validated) continue;
      const { collection, normalizedSchema, parsedLayout, parsedViews } = validated;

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

      throwIfIssues(
        `collection ${collection.archiveCollectionId}`,
        findRecordIdFieldMismatches(records, normalizedSchema)
      );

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
          if (outcome.isExternal) {
            attachmentRecords.push({
              attachmentId: outcome.attachmentId,
              recordId: outcome.ref.recordId,
              ownerKind: outcome.ref.ownerKind,
              ownerId: outcome.ref.ownerId,
              fieldCode: outcome.ref.fieldCode,
              subtableCode: outcome.ref.subtableCode,
              rowId: outcome.ref.rowId,
              sourceFileId: outcome.ref.sourceFileId,
              originalName: outcome.ref.originalName,
              archivePath: null,
              mimeType: outcome.ref.mimeType,
              sizeBytes: outcome.ref.sizeBytes,
              sha256: null,
              status: 'external',
              errorMessage: null,
              ...(outcome.ref.externalUrl ? { externalUrl: outcome.ref.externalUrl } : {}),
            });
          } else if (outcome.bytes && outcome.sha256) {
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
              ownerKind: outcome.ref.ownerKind,
              ownerId: outcome.ref.ownerId,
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
              ...(outcome.ref.externalUrl ? { externalUrl: outcome.ref.externalUrl } : {}),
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
              ...(outcome.ref.sourceFileId ? { sourceFileId: outcome.ref.sourceFileId } : {}),
              fileName: outcome.ref.originalName,
              message: errMsg,
            });
            attachmentRecords.push({
              attachmentId: outcome.attachmentId,
              recordId: outcome.ref.recordId,
              ownerKind: outcome.ref.ownerKind,
              ownerId: outcome.ref.ownerId,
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
              ...(outcome.ref.externalUrl ? { externalUrl: outcome.ref.externalUrl } : {}),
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
          const isExternal = !ref.sourceFileId && Boolean(ref.externalUrl);
          attachmentRecords.push({
            attachmentId: formatAttachmentId(i),
            recordId: ref.recordId,
            ownerKind: ref.ownerKind,
            ownerId: ref.ownerId,
            fieldCode: ref.fieldCode,
            subtableCode: ref.subtableCode,
            rowId: ref.rowId,
            sourceFileId: ref.sourceFileId,
            originalName: ref.originalName,
            archivePath: null,
            mimeType: ref.mimeType,
            sizeBytes: ref.sizeBytes,
            sha256: null,
            status: isExternal ? 'external' : 'skipped',
            errorMessage: null,
            ...(ref.externalUrl ? { externalUrl: ref.externalUrl } : {}),
          });
        }
      }

      const recordsWithAttachmentIds = bindAttachmentIdsToRecords(
        records,
        normalizedSchema.fields,
        attachmentRecords
      );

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

      const builtSqlite = await buildRecordsSqlite({
        archiveCollectionId: collection.archiveCollectionId,
        sourceCollectionId: collection.sourceCollectionId,
        collectionName: collection.name,
        createdAt: colStartedAt,
        schemaFields: normalizedSchema.fields,
        records: recordsWithAttachmentIds,
        attachments: attachmentRecords,
        overrideWasmBinary: params.overrideWasmBinary,
      });

      yield await registerAndBuildEntry(paths.recordsSqlite, builtSqlite.bytes);
      if (builtSqlite.invalidTemporalValueCount > 0) {
        const msg = `アプリ「${collection.name}」(ID:${collection.sourceCollectionId}) の日時値 ${builtSqlite.invalidTemporalValueCount} 件が規定形式（RFC 3339 等）でないため、日時による絞り込み・並べ替えの対象外です（値そのものは保持しています）。`;
        colWarnings.push(msg);
        globalWarnings.push(msg);
      }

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

      if (parsedLayout !== undefined) {
        yield await registerAndBuildEntry(paths.layout, encodeJson(parsedLayout));
        artifactsMap.layout = paths.layout;
      }
      if (parsedViews !== undefined) {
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
        ...(collection.sourceSystemId ? { sourceSystemId: collection.sourceSystemId } : {}),
        sourceCollectionId: collection.sourceCollectionId,
        namespace: collection.namespace,
        name: collection.name,
        isRoot: collection.isRoot,
        accessScope: collection.accessScope,
        sourceQuery: collection.sourceQuery,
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

    const locale = params.locale ?? resolveLocale();
    const manifest = ArchiveManifestSchema.parse({
      format: ARCHIVE_FORMAT_ID,
      formatVersion: ARCHIVE_FORMAT_VERSION,
      archiveId: params.archiveId,
      generator: params.generator,
      createdAt: finishedAt,
      startedAt,
      finishedAt,
      timezone: params.timezone?.trim() || resolveTimezone(),
      ...(locale ? { locale } : {}),
      source: params.source,
      rootArchiveCollectionId: params.rootArchiveCollectionId,
      collections: collectionManifests,
      excludedCollections: [...params.excludedCollections],
      status: overallStatus,
      warnings: globalWarnings,
      knownLimitations: KNOWN_LIMITATIONS,
      errors,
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
