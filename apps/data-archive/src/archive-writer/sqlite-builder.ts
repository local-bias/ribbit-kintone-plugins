import {
  ARCHIVE_FORMAT_VERSION,
  type ArchiveAttachmentRecordInput,
  type CanonicalRecordInput,
  type NormalizedField,
  RECORDS_SQLITE_DDL,
  RECORDS_SQLITE_FINALIZE_SQL,
} from '../archive-format';
import { extractRecordForSqlite } from './field-extractor';
import { loadSqlite3 } from './sqlite-loader';

export type BuildRecordsSqliteParams = {
  archiveCollectionId: string;
  sourceCollectionId: string;
  collectionName: string;
  createdAt: string;
  schemaFields: readonly NormalizedField[];
  records: readonly CanonicalRecordInput[];
  attachments: readonly ArchiveAttachmentRecordInput[];
  overrideWasmBinary?: Uint8Array;
};

/**
 * 1 コレクション分の `records.sqlite` 単一バイナリを生成する。
 * - 正規化レコード + 元生データ + 型付き field_values + attachments + FTS5(trigram) を構築
 * - 最後に journal_mode=DELETE & VACUUM を実行し、HTTP Range 読み取りに最適な単一ファイルにする
 */
export const buildRecordsSqlite = async (params: BuildRecordsSqliteParams): Promise<Uint8Array> => {
  const sqlite3 = await loadSqlite3(params.overrideWasmBinary);
  const db = new sqlite3.oo1.DB(':memory:', 'c');

  try {
    db.exec(RECORDS_SQLITE_DDL);

    const insertMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    const insertRecord = db.prepare(
      `INSERT INTO records (
        record_id, revision, created_at, updated_at,
        creator_id, creator_name, modifier_id, modifier_name,
        fields_json, source_raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertFieldValue = db.prepare(
      `INSERT INTO field_values (
        record_id, field_code, subtable_code, row_id,
        value_type, text_value, num_value, date_value, raw_value_json
      ) VALUES (?, ?, ?, ?, ?, ?, CAST(? AS REAL), ?, ?)`
    );
    const insertFts = db.prepare('INSERT INTO records_fts (record_id, search_text) VALUES (?, ?)');
    const insertAttachment = db.prepare(
      `INSERT INTO attachments (
        attachment_id, record_id, field_code, subtable_code, row_id,
        source_file_id, original_name, archive_path, mime_type, size_bytes,
        sha256, status, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    try {
      db.exec('BEGIN TRANSACTION;');

      const metaPairs: Array<[string, string]> = [
        ['format_version', ARCHIVE_FORMAT_VERSION],
        ['archive_collection_id', params.archiveCollectionId],
        ['source_collection_id', params.sourceCollectionId],
        ['collection_name', params.collectionName],
        ['created_at', params.createdAt],
        ['record_count', String(params.records.length)],
        ['attachment_count', String(params.attachments.length)],
      ];
      for (const [key, value] of metaPairs) {
        insertMeta.bind([key, value]).step();
        insertMeta.reset(true);
      }

      for (const record of params.records) {
        const extracted = extractRecordForSqlite(record, params.schemaFields);
        const { meta, fieldValues, searchText } = extracted;

        insertRecord
          .bind([
            meta.recordId,
            meta.revision,
            meta.createdAt,
            meta.updatedAt,
            meta.creatorId,
            meta.creatorName,
            meta.modifierId,
            meta.modifierName,
            meta.fieldsJson,
            meta.sourceRawJson,
          ])
          .step();
        insertRecord.reset(true);

        for (const fv of fieldValues) {
          insertFieldValue
            .bind([
              fv.recordId,
              fv.fieldCode,
              fv.subtableCode,
              fv.rowId,
              fv.valueType,
              fv.textValue,
              fv.numValue !== null ? String(fv.numValue) : null,
              fv.dateValue,
              fv.rawValueJson,
            ])
            .step();
          insertFieldValue.reset(true);
        }

        insertFts.bind([meta.recordId, searchText]).step();
        insertFts.reset(true);
      }

      for (const att of params.attachments) {
        insertAttachment
          .bind([
            att.attachmentId,
            att.recordId,
            att.fieldCode,
            att.subtableCode,
            att.rowId,
            att.sourceFileId,
            att.originalName,
            att.archivePath,
            att.mimeType,
            att.sizeBytes,
            att.sha256,
            att.status,
            att.errorMessage,
          ])
          .step();
        insertAttachment.reset(true);
      }

      db.exec('COMMIT;');
    } catch (error) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw error;
    } finally {
      insertMeta.finalize();
      insertRecord.finalize();
      insertFieldValue.finalize();
      insertFts.finalize();
      insertAttachment.finalize();
    }

    db.exec(RECORDS_SQLITE_FINALIZE_SQL);

    if (!db.pointer) {
      throw new Error('SQLite database pointer is not available for export');
    }
    const exported = sqlite3.capi.sqlite3_js_db_export(db.pointer);
    return new Uint8Array(exported);
  } finally {
    db.close();
  }
};
