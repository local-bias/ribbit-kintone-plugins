import { SQLITE_APPLICATION_ID, SQLITE_PAGE_SIZE, SQLITE_USER_VERSION } from './constants';

/**
 * `records.sqlite` の公式 DDL（herita v1.0.0 正本準拠）。
 * - 単一ファイル完結・HTTP Range 読み取りを前提に、application_id・user_version・page_size・DELETE ジャーナルモードを指定する。
 * - herita 正規化フィールド値マップを `records.fields_json` に、元システムの無加工原データを `records.source_raw_json` に分離保持する。
 * - 検索・結合・ソート用の型付き値を `field_values` へ派生させる。
 * - 日本語部分一致をオフラインで高速に行うため FTS5 の `trigram` トークナイザを用いる。
 */
export const RECORDS_SQLITE_DDL = `
PRAGMA application_id = ${SQLITE_APPLICATION_ID};
PRAGMA user_version = ${SQLITE_USER_VERSION};
PRAGMA page_size = ${SQLITE_PAGE_SIZE};
PRAGMA journal_mode = DELETE;
PRAGMA synchronous = OFF;
PRAGMA temp_store = MEMORY;

CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE records (
  record_id TEXT PRIMARY KEY,
  revision TEXT,
  created_at TEXT,
  updated_at TEXT,
  creator_id TEXT,
  creator_name TEXT,
  modifier_id TEXT,
  modifier_name TEXT,
  fields_json TEXT NOT NULL,
  source_raw_json TEXT
);

CREATE INDEX idx_records_updated_at ON records(updated_at);
CREATE INDEX idx_records_created_at ON records(created_at);

CREATE TABLE field_values (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL,
  field_code TEXT NOT NULL,
  subtable_code TEXT,
  row_id TEXT,
  value_type TEXT NOT NULL,
  text_value TEXT,
  num_value REAL,
  date_value TEXT,
  raw_value_json TEXT
);

CREATE INDEX idx_field_values_code_text ON field_values(field_code, text_value, record_id);
CREATE INDEX idx_field_values_code_num ON field_values(field_code, num_value, record_id);
CREATE INDEX idx_field_values_code_date ON field_values(field_code, date_value, record_id);
CREATE INDEX idx_field_values_record ON field_values(record_id);

CREATE TABLE attachments (
  attachment_id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  field_code TEXT NOT NULL,
  subtable_code TEXT,
  row_id TEXT,
  source_file_id TEXT,
  original_name TEXT NOT NULL,
  archive_path TEXT,
  mime_type TEXT,
  size_bytes INTEGER,
  sha256 TEXT,
  status TEXT NOT NULL,
  error_message TEXT
);

CREATE INDEX idx_attachments_record ON attachments(record_id);

CREATE VIRTUAL TABLE records_fts USING fts5(
  record_id UNINDEXED,
  search_text,
  tokenize = 'trigram'
);
`;

export const RECORDS_SQLITE_FINALIZE_SQL = `
PRAGMA journal_mode = DELETE;
VACUUM;
`;
