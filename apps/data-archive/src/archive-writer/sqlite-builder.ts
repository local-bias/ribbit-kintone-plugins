import {
  ARCHIVE_FORMAT_VERSION,
  type ArchiveAttachmentRecordInput,
  RECORDS_SQLITE_DDL,
  RECORDS_SQLITE_FINALIZE_SQL,
} from '../archive-format';
import { extractRecordForSqlite, type RawKintoneRecord } from './field-extractor';
import { loadSqlite3 } from './sqlite-loader';

export type BuildRecordsSqliteParams = {
  archiveAppId: string;
  sourceAppId: string;
  appName: string;
  createdAt: string;
  records: readonly RawKintoneRecord[];
  attachments: readonly ArchiveAttachmentRecordInput[];
  overrideWasmBinary?: Uint8Array;
};

/**
 * 1 アプリ分の `records.sqlite` 単一バイナリを生成する。
 * - 原レコード JSON + 型付き field_values + attachments + FTS5(trigram) を構築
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
        creator_code, creator_name, modifier_code, modifier_name, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        file_key, original_name, archive_path, mime_type, size_bytes,
        sha256, status, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    try {
      db.exec('BEGIN TRANSACTION;');

      const metaPairs: Array<[string, string]> = [
        ['format_version', ARCHIVE_FORMAT_VERSION],
        ['archive_app_id', params.archiveAppId],
        ['source_app_id', params.sourceAppId],
        ['app_name', params.appName],
        ['created_at', params.createdAt],
        ['record_count', String(params.records.length)],
        ['attachment_count', String(params.attachments.length)],
      ];
      for (const [key, value] of metaPairs) {
        insertMeta.bind([key, value]).step();
        insertMeta.reset(true);
      }

      for (let i = 0; i < params.records.length; i++) {
        const extracted = extractRecordForSqlite(params.records[i]!, i);
        const { meta, fieldValues, searchText } = extracted;

        insertRecord
          .bind([
            meta.recordId,
            meta.revision,
            meta.createdAt,
            meta.updatedAt,
            meta.creatorCode,
            meta.creatorName,
            meta.modifierCode,
            meta.modifierName,
            meta.rawJson,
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
            att.fileKey,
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
    // WASM ヒープから独立したコピーを返す
    return new Uint8Array(exported);
  } finally {
    db.close();
  }
};
