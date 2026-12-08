import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  ARCHIVE_FORMAT_VERSION,
  ArchiveChecksumsFileSchema,
  ArchiveManifestSchema,
  ArchiveRelationsFileSchema,
} from '../archive-format';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '../lib/viewer';
import { ARCHIVE_GENERATOR_NAME, createArchiveEntriesGenerator } from './archive-builder';
import { sha256Hex } from './checksum';
import type { RawKintoneRecord } from './field-extractor';
import { assertSafeArchivePath, buildAttachmentArchivePath } from './path-safety';
import { loadSqlite3 } from './sqlite-loader';
import { createUncompressedZipStream } from './zip-writer';

const streamToBytes = async (stream: ReadableStream<Uint8Array>): Promise<Uint8Array> => {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
};

/**
 * ZIP バイナリ内の全 Local File Header を走査し、ファイル名ごとの圧縮方式 (0=STORE, 8=DEFLATE) を取得する。
 */
const readZipCompressionMethods = (zipBytes: Uint8Array): Record<string, number> => {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const decoder = new TextDecoder();
  const result: Record<string, number> = {};

  for (let i = 0; i <= zipBytes.byteLength - 30; i++) {
    // Local file header signature: 0x04034b50
    if (view.getUint32(i, true) !== 0x04034b50) continue;
    const method = view.getUint16(i + 8, true);
    const nameLen = view.getUint16(i + 26, true);
    if (i + 30 + nameLen > zipBytes.byteLength) continue;
    const name = decoder.decode(zipBytes.subarray(i + 30, i + 30 + nameLen));
    result[name] = method;
  }
  return result;
};

describe('path-safety', () => {
  it('ZIP Slip・制御文字・不正パスを拒否する', () => {
    expect(() => assertSafeArchivePath('../evil.txt')).toThrow();
    expect(() => assertSafeArchivePath('apps/../secret.txt')).toThrow();
    expect(() => assertSafeArchivePath('/etc/passwd')).toThrow();
    expect(() => assertSafeArchivePath('apps\\a001\\records.sqlite')).toThrow();
    expect(() => assertSafeArchivePath('apps/a001/\0bad')).toThrow();
    expect(() => assertSafeArchivePath('apps/a001/line\nbreak.txt')).toThrow();
    expect(assertSafeArchivePath('apps/a001/records.sqlite')).toBe('apps/a001/records.sqlite');
  });

  it('同名ファイル・Windows末尾ドットでも衝突しない安全なパスを生成する', () => {
    const p1 = buildAttachmentArchivePath(
      'apps/a001/attachments',
      'att000001',
      '請求書/2026:01.pdf'
    );
    const p2 = buildAttachmentArchivePath(
      'apps/a001/attachments',
      'att000002',
      '請求書/2026:01.pdf'
    );
    const p3 = buildAttachmentArchivePath('apps/a001/attachments', 'att000003', 'report.. ');
    expect(p1).toBe('apps/a001/attachments/att000001_請求書_2026_01.pdf');
    expect(p2).toBe('apps/a001/attachments/att000002_請求書_2026_01.pdf');
    expect(p3).toBe('apps/a001/attachments/att000003_report');
    expect(p1).not.toBe(p2);
  });
});

describe('archive-builder E2E', () => {
  it('単一/複数アプリ・サブテーブル・同名添付・一部失敗を含むアーカイブを無圧縮ZIP+SQLiteで生成し検証できる', async () => {
    const pdfA = new TextEncoder().encode('%PDF-1.4 sample invoice A');
    const pdfB = new TextEncoder().encode('%PDF-1.4 sample invoice B');

    const { entries, getResult } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-001',
      generator: { name: 'data-archive', version: '1.0.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        guestSpaceId: null,
        executedBy: { code: 'admin', name: '管理者' },
      },
      rootArchiveAppId: 'a001',
      apps: [
        {
          archiveAppId: 'a001',
          sourceAppId: '101',
          guestSpaceId: null,
          appName: '案件管理',
          isRoot: true,
          isAppAdmin: true,
          queryCondition: null,
          includeAttachments: true,
          schemaRevision: '12',
          expectedRecordCount: 2,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveAppId: 'a001',
            sourceSystem: 'kintone',
            sourceAppId: '101',
            guestSpaceId: null,
            name: '案件管理',
            revision: '12',
            fields: [
              { code: 'title', label: '案件名', type: 'SINGLE_LINE_TEXT' },
              { code: 'amount', label: '金額', type: 'NUMBER' },
            ],
          },
          sourceSchema: { properties: { title: { type: 'SINGLE_LINE_TEXT' } } },
          layout: { layout: [] },
          views: { views: {} },
          appSettings: { name: '案件管理' },
          actions: { actions: {} },
          fetchRecords: async (): Promise<RawKintoneRecord[]> => [
            {
              $id: { type: '__ID__', value: '1' },
              $revision: { type: '__REVISION__', value: '3' },
              作成日時: { type: 'CREATED_TIME', value: '2026-01-10T09:00:00Z' },
              更新日時: { type: 'UPDATED_TIME', value: '2026-02-15T12:30:00Z' },
              作成者: { type: 'CREATOR', value: { code: 'tanaka', name: '田中太郎' } },
              title: { type: 'SINGLE_LINE_TEXT', value: '株式会社テスト商事の年間保守' },
              amount: { type: 'NUMBER', value: '1250000' },
              tags: { type: 'CHECK_BOX', value: ['重要', '過年度'] },
              files: {
                type: 'FILE',
                value: [
                  {
                    fileKey: 'fk-1',
                    name: '見積書.pdf',
                    contentType: 'application/pdf',
                    size: '25',
                  },
                  {
                    fileKey: 'fk-2',
                    name: '見積書.pdf',
                    contentType: 'application/pdf',
                    size: '25',
                  },
                ],
              },
              items: {
                type: 'SUBTABLE',
                value: [
                  {
                    id: 'row-10',
                    value: {
                      item_name: { type: 'SINGLE_LINE_TEXT', value: 'サーバー保守作業' },
                      item_price: { type: 'NUMBER', value: '500000' },
                    },
                  },
                ],
              },
            },
            {
              $id: { type: '__ID__', value: '2' },
              $revision: { type: '__REVISION__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '添付取得失敗テスト案件' },
              files: {
                type: 'FILE',
                value: [
                  {
                    fileKey: 'fk-fail',
                    name: '破損.pdf',
                    contentType: 'application/pdf',
                    size: '10',
                  },
                ],
              },
            },
          ],
          downloadAttachment: async (ref) => {
            if (ref.fileKey === 'fk-1') return pdfA;
            if (ref.fileKey === 'fk-2') return pdfB;
            throw new Error('HTTP 404 Not Found');
          },
        },
        {
          archiveAppId: 'a002',
          sourceAppId: '102',
          guestSpaceId: null,
          appName: '顧客マスタ',
          isRoot: false,
          isAppAdmin: false,
          queryCondition: null,
          includeAttachments: false,
          schemaRevision: '5',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveAppId: 'a002',
            sourceSystem: 'kintone',
            sourceAppId: '102',
            guestSpaceId: null,
            name: '顧客マスタ',
            revision: '5',
            fields: [{ code: 'customer_name', label: '顧客名', type: 'SINGLE_LINE_TEXT' }],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async (): Promise<RawKintoneRecord[]> => [
            {
              $id: { type: '__ID__', value: '10' },
              $revision: { type: '__REVISION__', value: '2' },
              customer_name: { type: 'SINGLE_LINE_TEXT', value: '株式会社テスト商事' },
            },
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [
        {
          id: 'r001',
          type: 'lookup',
          source: { appId: 'a001', fieldCode: 'customer_code' },
          target: { sourceSystemId: 's001', sourceAppId: '102', fieldCode: 'customer_code' },
          targetArchiveAppId: 'a002',
          status: 'included',
        },
      ],
      excludedApps: [
        {
          sourceAppId: '103',
          guestSpaceId: null,
          appName: '契約マスタ',
          reason: 'not_selected',
          referencedBy: [
            { sourceAppId: '101', relationType: 'relatedRecords', fieldCode: 'contracts' },
          ],
        },
      ],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const result = getResult();
    expect(result).not.toBeNull();

    // 1. records.sqlite を含む全エントリが無圧縮 (STORE = 0) であること
    const methods = readZipCompressionMethods(zipBytes);
    expect(methods['apps/a001/records.sqlite']).toBe(0);
    expect(methods['apps/a002/records.sqlite']).toBe(0);
    expect(methods['manifest.json']).toBe(0);

    // 2. ZIP 展開＆スキーマ検証
    const files = unzipSync(zipBytes);
    const decodeText = (name: string) => new TextDecoder().decode(files[name]!);

    const manifest = ArchiveManifestSchema.parse(JSON.parse(decodeText('manifest.json')));
    const relations = ArchiveRelationsFileSchema.parse(JSON.parse(decodeText('relations.json')));
    const checksums = ArchiveChecksumsFileSchema.parse(JSON.parse(decodeText('checksums.json')));

    // a001 は添付1件失敗、a002 は非管理者なので両方 partial → 全体 partial
    expect(manifest.status).toBe('partial');
    expect(manifest.apps).toHaveLength(2);
    expect(manifest.apps[0]!.attachmentSavedCount).toBe(2);
    expect(manifest.apps[0]!.attachmentFailedCount).toBe(1);
    expect(manifest.apps[1]!.isAppAdmin).toBe(false);
    expect(manifest.errors).toHaveLength(1);
    expect(relations.relations).toHaveLength(1);

    // 3. checksums.json の全エントリが実バイナリと一致し、checksums.json 自身は除外されていること
    expect(checksums.entries['checksums.json']).toBeUndefined();
    for (const [entryPath, expected] of Object.entries(checksums.entries)) {
      const actualBytes = files[entryPath];
      expect(actualBytes, `Missing file ${entryPath}`).toBeDefined();
      expect(actualBytes!.byteLength).toBe(expected.bytes);
      expect(await sha256Hex(actualBytes!)).toBe(expected.sha256);
    }

    // 4. apps/a001/records.sqlite を SQLite として再オープンして中身と FTS5 trigram を検証
    const sqliteBytes = files['apps/a001/records.sqlite']!;
    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');
    try {
      const ptr = sqlite3.wasm.allocFromTypedArray(sqliteBytes);
      const rc = sqlite3.capi.sqlite3_deserialize(
        db.pointer!,
        'main',
        ptr,
        sqliteBytes.byteLength,
        sqliteBytes.byteLength,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
      );
      expect(rc).toBe(0);

      const recordCount = db.selectValue('SELECT COUNT(*) FROM records');
      expect(recordCount).toBe(2);

      const ftsHits = db.exec({
        sql: "SELECT record_id FROM records_fts WHERE records_fts MATCH '保守作業'",
        returnValue: 'resultRows',
      });
      expect(ftsHits).toEqual([['1']]);

      const subtablePrice = db.selectValue(
        "SELECT num_value FROM field_values WHERE record_id = '1' AND subtable_code = 'items' AND field_code = 'item_price'"
      );
      expect(subtablePrice).toBe(500000);

      const attRows = db.exec({
        sql: 'SELECT attachment_id, status, archive_path FROM attachments ORDER BY attachment_id',
        returnValue: 'resultRows',
      });
      expect(attRows).toEqual([
        ['att000001', 'saved', 'apps/a001/attachments/att000001_見積書.pdf'],
        ['att000002', 'saved', 'apps/a001/attachments/att000002_見積書.pdf'],
        ['att000003', 'failed', null],
      ]);
    } finally {
      db.close();
    }
  });

  it('64bit整数上限超の大桁数値とNULL数値を正しく格納し、期待件数不一致時は partial と警告を記録する', async () => {
    const bigDecimal = '12345678901234567890.12345';
    const negBigDecimal = '-12345678901234567890.12345';
    expect(ARCHIVE_GENERATOR_NAME).toBe('herita-kintone-exporter');

    const { entries } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-big-num',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '1.0.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        guestSpaceId: null,
        executedBy: { code: 'admin', name: '管理者' },
      },
      rootArchiveAppId: 'a001',
      apps: [
        {
          archiveAppId: 'a001',
          sourceAppId: '201',
          guestSpaceId: null,
          appName: '大桁数値テスト',
          isRoot: true,
          isAppAdmin: true,
          queryCondition: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 2, // 実取得は 1 件 → countMismatch で partial
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveAppId: 'a001',
            sourceSystem: 'kintone',
            sourceAppId: '201',
            guestSpaceId: null,
            name: '大桁数値テスト',
            revision: '1',
            fields: [
              { code: 'big_amount', label: '大桁金額', type: 'NUMBER' },
              { code: 'neg_amount', label: '負の大桁金額', type: 'NUMBER' },
              { code: 'memo', label: 'メモ', type: 'SINGLE_LINE_TEXT' },
            ],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async (): Promise<RawKintoneRecord[]> => [
            {
              $id: { type: '__ID__', value: '1' },
              big_amount: { type: 'NUMBER', value: bigDecimal },
              neg_amount: { type: 'NUMBER', value: negBigDecimal },
              memo: { type: 'SINGLE_LINE_TEXT', value: '非数値テキスト' },
            },
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedApps: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const files = unzipSync(zipBytes);
    const manifestBytes = files['manifest.json'];
    expect(manifestBytes).toBeDefined();
    if (!manifestBytes) throw new Error('manifest.json missing');
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(manifestBytes))
    );

    expect(manifest.generator.name).toBe('herita-kintone-exporter');
    expect(manifest.apps[0]?.status).toBe('partial');
    expect(manifest.status).toBe('partial');
    expect(manifest.apps[0]?.warnings.some((w) => w.includes('期待件数（2件）と異なります'))).toBe(
      true
    );
    expect(manifest.warnings.some((w) => w.includes('期待件数（2件）と異なります'))).toBe(true);

    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');
    try {
      const sqliteBytes = files['apps/a001/records.sqlite'];
      expect(sqliteBytes).toBeDefined();
      if (!sqliteBytes || !db.pointer) throw new Error('sqlite bytes or db pointer missing');
      const ptr = sqlite3.wasm.allocFromTypedArray(sqliteBytes);
      const rc = sqlite3.capi.sqlite3_deserialize(
        db.pointer,
        'main',
        ptr,
        sqliteBytes.byteLength,
        sqliteBytes.byteLength,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
      );
      expect(rc).toBe(0);

      const numVal = db.selectValue(
        "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'big_amount'"
      ) as number;
      expect(numVal).toBe(Number(bigDecimal));

      const negNumVal = db.selectValue(
        "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'neg_amount'"
      ) as number;
      expect(negNumVal).toBe(Number(negBigDecimal));

      const textNumVal = db.selectValue(
        "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'memo'"
      );
      expect(textNumVal).toBeNull();

      const rawJson = db.selectValue(
        "SELECT raw_json FROM records WHERE record_id = '1'"
      ) as string;
      expect(JSON.parse(rawJson).big_amount.value).toBe(bigDecimal);
      expect(JSON.parse(rawJson).neg_amount.value).toBe(negBigDecimal);
    } finally {
      db.close();
    }
  });

  it('管理者権限あり・添付失敗なし・期待件数一致または未指定のとき complete_for_scope になる', async () => {
    const { entries } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-complete',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '1.0.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        guestSpaceId: null,
        executedBy: { code: 'admin', name: '管理者' },
      },
      rootArchiveAppId: 'a001',
      apps: [
        {
          archiveAppId: 'a001',
          sourceAppId: '301',
          guestSpaceId: null,
          appName: '件数一致アプリ',
          isRoot: true,
          isAppAdmin: true,
          queryCondition: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveAppId: 'a001',
            sourceSystem: 'kintone',
            sourceAppId: '301',
            guestSpaceId: null,
            name: '件数一致アプリ',
            revision: '1',
            fields: [{ code: 'title', label: 'タイトル', type: 'SINGLE_LINE_TEXT' }],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async (): Promise<RawKintoneRecord[]> => [
            {
              $id: { type: '__ID__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '正常レコード' },
            },
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
        {
          archiveAppId: 'a002',
          sourceAppId: '302',
          guestSpaceId: null,
          appName: '期待件数未指定アプリ',
          isRoot: false,
          isAppAdmin: true,
          queryCondition: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: null,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveAppId: 'a002',
            sourceSystem: 'kintone',
            sourceAppId: '302',
            guestSpaceId: null,
            name: '期待件数未指定アプリ',
            revision: '1',
            fields: [{ code: 'title', label: 'タイトル', type: 'SINGLE_LINE_TEXT' }],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async (): Promise<RawKintoneRecord[]> => [
            {
              $id: { type: '__ID__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '関連レコード' },
            },
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedApps: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const files = unzipSync(zipBytes);
    const manifestBytes = files['manifest.json'];
    expect(manifestBytes).toBeDefined();
    if (!manifestBytes) throw new Error('manifest.json missing');
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(manifestBytes))
    );

    expect(manifest.apps[0]?.status).toBe('complete_for_scope');
    expect(manifest.apps[1]?.status).toBe('complete_for_scope');
    expect(manifest.status).toBe('complete_for_scope');
    expect(manifest.warnings).toEqual([]);

    const readmeBytes = files['README.md'];
    expect(readmeBytes).toBeDefined();
    if (!readmeBytes) throw new Error('README.md missing');
    const readmeText = new TextDecoder().decode(readmeBytes);
    expect(readmeText).toContain('## 閲覧方法');
    expect(readmeText).toContain(HERITA_VIEWER_NAME);
    expect(readmeText).toContain(`<${HERITA_VIEWER_URL}>`);
  });
});
