import { loadSqlite3 } from '@herita/archive-core';
import { describe, expect, it } from 'vitest';

describe('sqlite-loader PoC', () => {
  it('FTS5 trigram + VACUUM + sqlite3_js_db_export でオフラインSQLiteバイナリを生成できる', async () => {
    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');

    try {
      db.exec(`
        PRAGMA page_size = 4096;
        PRAGMA journal_mode = DELETE;
        CREATE TABLE records (
          record_id TEXT PRIMARY KEY,
          raw_json TEXT NOT NULL
        );
        CREATE VIRTUAL TABLE records_fts USING fts5(
          record_id UNINDEXED,
          search_text,
          tokenize = 'trigram'
        );
      `);

      db.exec({
        sql: 'INSERT INTO records (record_id, raw_json) VALUES (?, ?)',
        bind: ['1', JSON.stringify({ title: '株式会社テスト商事の請求書' })],
      });
      db.exec({
        sql: 'INSERT INTO records_fts (record_id, search_text) VALUES (?, ?)',
        bind: ['1', '株式会社テスト商事の請求書'],
      });

      const hits = db.exec({
        sql: "SELECT record_id FROM records_fts WHERE records_fts MATCH 'テスト商事'",
        returnValue: 'resultRows',
      });
      expect(hits).toEqual([['1']]);

      db.exec('VACUUM;');
      const bytes = sqlite3.capi.sqlite3_js_db_export(db.pointer!);

      // SQLite 3 ファイルヘッダマジック ("SQLite format 3\0")
      const header = new TextDecoder().decode(bytes.subarray(0, 16));
      expect(header).toBe('SQLite format 3\0');
      expect(bytes.byteLength).toBeGreaterThanOrEqual(4096);
    } finally {
      db.close();
    }
  });

  it('不正なWASMバイナリで初期化失敗したときハングせず確実にrejectする', async () => {
    const brokenWasm = new Uint8Array([0, 1, 2, 3]);
    await expect(loadSqlite3(brokenWasm)).rejects.toThrow();
  });
});
