import {
  convertKintoneLayoutToNormalized,
  convertKintoneRecordToCanonical,
  convertKintoneViewsToNormalized,
  loadSqlite3,
  openArchive,
  type KintoneRawRecord as RawKintoneRecord,
  sha256Hex,
  verifyArchiveSource,
  ZipArchiveSource,
} from '@herita/archive-core';
import {
  ARCHIVE_FORMAT_ID,
  ARCHIVE_FORMAT_VERSION,
  ArchiveChecksumsFileSchema,
  ArchiveManifestSchema,
  ArchiveRelationsFileSchema,
  ATTACHMENT_SHARD_THRESHOLD,
  NormalizedLayoutFileSchema,
  NormalizedViewsFileSchema,
  SQLITE_APPLICATION_ID,
  SQLITE_USER_VERSION,
} from '@herita/archive-format';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '../lib/viewer';
import { ARCHIVE_GENERATOR_NAME, createArchiveEntriesGenerator } from './archive-builder';
import { assertSafeArchivePath, buildAttachmentArchivePath } from './path-safety';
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

const readZipCompressionMethods = (zipBytes: Uint8Array): Record<string, number> => {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const decoder = new TextDecoder();
  const result: Record<string, number> = {};

  for (let i = 0; i <= zipBytes.byteLength - 30; i++) {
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
    expect(() => assertSafeArchivePath('collections/../secret.txt')).toThrow();
    expect(() => assertSafeArchivePath('/etc/passwd')).toThrow();
    expect(() => assertSafeArchivePath('collections\\c001\\records.sqlite')).toThrow();
    expect(() => assertSafeArchivePath('collections/c001/\0bad')).toThrow();
    expect(() => assertSafeArchivePath('collections/c001/line\nbreak.txt')).toThrow();
    expect(assertSafeArchivePath('collections/c001/records.sqlite')).toBe(
      'collections/c001/records.sqlite'
    );
  });

  it('同名ファイル・Windows末尾ドットでも衝突しない安全なパスを生成する', () => {
    const p1 = buildAttachmentArchivePath(
      'collections/c001/attachments',
      'att000001',
      '請求書/2026:01.pdf'
    );
    const p2 = buildAttachmentArchivePath(
      'collections/c001/attachments',
      'att000002',
      '請求書/2026:01.pdf'
    );
    const p3 = buildAttachmentArchivePath('collections/c001/attachments', 'att000003', 'report.. ');
    expect(p1).toBe('collections/c001/attachments/att000001_請求書_2026_01.pdf');
    expect(p2).toBe('collections/c001/attachments/att000002_請求書_2026_01.pdf');
    expect(p3).toBe('collections/c001/attachments/att000003_report');
    expect(p1).not.toBe(p2);

    expect(
      buildAttachmentArchivePath('collections/c001/attachments', 'att000001', 'a.txt', {
        shard: true,
      })
    ).toBe('collections/c001/attachments/000/att000001_a.txt');
    expect(
      buildAttachmentArchivePath('collections/c001/attachments', 'att001001', 'b.txt', {
        shard: true,
      })
    ).toBe('collections/c001/attachments/001/att001001_b.txt');
  });
});

describe('archive-builder E2E (herita v1.1.0)', () => {
  it('複数コレクション・サブテーブル・同名添付・一部失敗・正規化layout/views・artifactsを含むアーカイブを無圧縮ZIP+SQLiteで生成し検証できる', async () => {
    const pdfA = new TextEncoder().encode('%PDF-1.4 sample invoice A');
    const pdfB = new TextEncoder().encode('%PDF-1.4 sample invoice B');

    const c1Fields = [
      { code: '$id', label: 'レコードID', type: 'record_id' as const, sourceType: '__ID__' },
      { code: 'title', label: '案件名', type: 'text' as const, sourceType: 'SINGLE_LINE_TEXT' },
      { code: 'amount', label: '金額', type: 'number' as const, sourceType: 'NUMBER' },
      { code: 'tags', label: 'タグ', type: 'multi_select' as const, sourceType: 'CHECK_BOX' },
      { code: 'files', label: '添付', type: 'file' as const, sourceType: 'FILE' },
      {
        code: 'items',
        label: '明細',
        type: 'subtable' as const,
        sourceType: 'SUBTABLE',
        subtableFields: [
          {
            code: 'item_name',
            label: '品目',
            type: 'text' as const,
            sourceType: 'SINGLE_LINE_TEXT',
          },
          { code: 'item_price', label: '単価', type: 'number' as const, sourceType: 'NUMBER' },
        ],
      },
    ];

    const { entries, getResult } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-001',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '1.1.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '101',
          namespace: null,
          name: '案件管理',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: { dialect: 'kintone', expression: 'amount > 0' },
          includeAttachments: true,
          schemaRevision: '12',
          expectedRecordCount: 2,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '101',
            namespace: null,
            name: '案件管理',
            revision: '12',
            fields: c1Fields,
          },
          sourceSchema: { properties: { title: { type: 'SINGLE_LINE_TEXT' } } },
          layout: convertKintoneLayoutToNormalized(
            'c001',
            { layout: [{ type: 'ROW', fields: [{ code: 'title' }, { code: 'amount' }] }] },
            c1Fields
          ),
          views: convertKintoneViewsToNormalized(
            'c001',
            { views: { 一覧: { type: 'LIST', index: '0', fields: ['title', 'amount'] } } },
            c1Fields
          ),
          artifacts: {
            appSettings: { fileName: 'app-settings.json', data: { name: '案件管理' } },
            actions: { fileName: 'actions.json', data: { actions: {} } },
          },
          fetchRecords: async () => {
            const rawRecords: RawKintoneRecord[] = [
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
            ];
            return rawRecords.map((r, i) => convertKintoneRecordToCanonical(r, i));
          },
          downloadAttachment: async (ref) => {
            if (ref.sourceFileId === 'fk-1') return pdfA;
            if (ref.sourceFileId === 'fk-2') return pdfB;
            throw new Error('HTTP 404 Not Found');
          },
        },
        {
          archiveCollectionId: 'c002',
          sourceCollectionId: '102',
          namespace: null,
          name: '顧客マスタ',
          isRoot: false,
          accessScope: 'scoped',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '5',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c002',
            sourceSystem: 'kintone',
            sourceCollectionId: '102',
            namespace: null,
            name: '顧客マスタ',
            revision: '5',
            fields: [
              {
                code: 'customer_name',
                label: '顧客名',
                type: 'text',
                sourceType: 'SINGLE_LINE_TEXT',
              },
            ],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async () => [
            convertKintoneRecordToCanonical({
              $id: { type: '__ID__', value: '10' },
              $revision: { type: '__REVISION__', value: '2' },
              customer_name: { type: 'SINGLE_LINE_TEXT', value: '株式会社テスト商事' },
            }),
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [
        {
          id: 'r001',
          type: 'lookup',
          cardinality: 'one',
          source: { archiveCollectionId: 'c001', fieldCode: 'customer_code' },
          targets: [
            {
              sourceSystem: 'kintone',
              sourceSystemId: 's001',
              sourceCollectionId: '102',
              namespace: null,
              archiveCollectionId: 'c002',
              status: 'included',
              key: { kind: 'field', fieldCode: 'customer_code' },
            },
          ],
        },
      ],
      excludedCollections: [
        {
          sourceCollectionId: '103',
          namespace: null,
          name: '契約マスタ',
          reason: 'not_selected',
          referencedBy: [
            { sourceCollectionId: '101', relationType: 'relatedRecords', fieldCode: 'contracts' },
          ],
        },
      ],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const result = getResult();
    expect(result).not.toBeNull();

    // 1. records.sqlite を含む全エントリが無圧縮 (STORE = 0) であること
    const methods = readZipCompressionMethods(zipBytes);
    expect(methods['collections/c001/records.sqlite']).toBe(0);
    expect(methods['collections/c002/records.sqlite']).toBe(0);
    expect(methods['manifest.json']).toBe(0);

    // 2. ZIP 展開＆スキーマ検証
    const files = unzipSync(zipBytes);
    const decodeText = (name: string) => new TextDecoder().decode(files[name]!);

    const manifest = ArchiveManifestSchema.parse(JSON.parse(decodeText('manifest.json')));
    const relations = ArchiveRelationsFileSchema.parse(JSON.parse(decodeText('relations.json')));
    const checksums = ArchiveChecksumsFileSchema.parse(JSON.parse(decodeText('checksums.json')));
    const layout = NormalizedLayoutFileSchema.parse(
      JSON.parse(decodeText('collections/c001/layout.json'))
    );
    const views = NormalizedViewsFileSchema.parse(
      JSON.parse(decodeText('collections/c001/views.json'))
    );

    expect(layout.sections).toHaveLength(1);
    expect(views.views[0]?.fields).toEqual(['title', 'amount']);

    // c001 は添付1件失敗、c002 は scoped（非管理者）なので両方 partial → 全体 partial
    expect(manifest.format).toBe(ARCHIVE_FORMAT_ID);
    expect(manifest.status).toBe('partial');
    expect(manifest.collections).toHaveLength(2);
    expect(manifest.collections[0]!.sourceQuery).toEqual({
      dialect: 'kintone',
      expression: 'amount > 0',
    });
    expect(manifest.collections[0]!.attachmentSavedCount).toBe(2);
    expect(manifest.collections[0]!.attachmentFailedCount).toBe(1);
    expect(manifest.collections[0]!.artifacts.appSettings).toBe(
      'collections/c001/artifacts/app-settings.json'
    );
    expect(manifest.collections[1]!.accessScope).toBe('scoped');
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

    // 4. collections/c001/records.sqlite を SQLite として再オープンして中身・PRAGMA・FTS5 trigram を検証
    const sqliteBytes = files['collections/c001/records.sqlite']!;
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

      expect(db.selectValue('PRAGMA application_id')).toBe(SQLITE_APPLICATION_ID);
      expect(db.selectValue('PRAGMA user_version')).toBe(SQLITE_USER_VERSION);
      expect(db.selectValue('SELECT COUNT(*) FROM records')).toBe(2);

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
        sql: 'SELECT attachment_id, owner_kind, status, archive_path, source_file_id FROM attachments ORDER BY attachment_id',
        returnValue: 'resultRows',
      });
      expect(attRows).toEqual([
        [
          'att000001',
          'field',
          'saved',
          'collections/c001/attachments/att000001_見積書.pdf',
          'fk-1',
        ],
        [
          'att000002',
          'field',
          'saved',
          'collections/c001/attachments/att000002_見積書.pdf',
          'fk-2',
        ],
        ['att000003', 'field', 'failed', null, 'fk-fail'],
      ]);

      // fields_json の file 参照に attachmentId が 1 対 1 で紐付いていること
      const rec1Fields = JSON.parse(
        db.selectValue("SELECT fields_json FROM records WHERE record_id = '1'") as string
      ) as { $id: string; files: Array<{ attachmentId?: string; sourceFileId?: string }> };
      expect(rec1Fields.$id).toBe('1');
      expect(rec1Fields.files.map((f) => f.attachmentId)).toEqual(['att000001', 'att000002']);

      // コメント・変更履歴テーブルが作成されていること
      expect(db.selectValue('SELECT COUNT(*) FROM record_comments')).toBe(0);
      expect(db.selectValue('SELECT COUNT(*) FROM record_history')).toBe(0);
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
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '1.1.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '201',
          namespace: null,
          name: '大桁数値テスト',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 2,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '201',
            namespace: null,
            name: '大桁数値テスト',
            revision: '1',
            fields: [
              { code: 'big_amount', label: '大桁金額', type: 'number', sourceType: 'NUMBER' },
              { code: 'neg_amount', label: '負の大桁金額', type: 'number', sourceType: 'NUMBER' },
              { code: 'memo', label: 'メモ', type: 'text', sourceType: 'SINGLE_LINE_TEXT' },
            ],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async () => [
            convertKintoneRecordToCanonical({
              $id: { type: '__ID__', value: '1' },
              big_amount: { type: 'NUMBER', value: bigDecimal },
              neg_amount: { type: 'NUMBER', value: negBigDecimal },
              memo: { type: 'SINGLE_LINE_TEXT', value: '非数値テキスト' },
            }),
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const files = unzipSync(zipBytes);
    const manifestBytes = files['manifest.json']!;
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(manifestBytes))
    );

    expect(manifest.collections[0]?.status).toBe('partial');
    expect(manifest.status).toBe('partial');
    expect(
      manifest.collections[0]?.warnings.some((w) => w.includes('期待件数（2件）と異なります'))
    ).toBe(true);

    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');
    try {
      const sqliteBytes = files['collections/c001/records.sqlite']!;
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

      expect(
        db.selectValue(
          "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'big_amount'"
        )
      ).toBe(Number(bigDecimal));
      expect(
        db.selectValue(
          "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'neg_amount'"
        )
      ).toBe(Number(negBigDecimal));
      expect(
        db.selectValue(
          "SELECT num_value FROM field_values WHERE record_id = '1' AND field_code = 'memo'"
        )
      ).toBeNull();

      const fieldsJson = db.selectValue(
        "SELECT fields_json FROM records WHERE record_id = '1'"
      ) as string;
      expect(JSON.parse(fieldsJson).big_amount).toBe(bigDecimal);
      expect(JSON.parse(fieldsJson).neg_amount).toBe(negBigDecimal);

      const sourceRawJson = db.selectValue(
        "SELECT source_raw_json FROM records WHERE record_id = '1'"
      ) as string;
      expect(JSON.parse(sourceRawJson).big_amount.value).toBe(bigDecimal);
    } finally {
      db.close();
    }
  });

  it('全件権限・添付失敗なし・期待件数一致または未指定のとき complete_for_scope になる', async () => {
    const { entries } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-complete',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '1.1.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '301',
          namespace: null,
          name: '件数一致アプリ',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '301',
            namespace: null,
            name: '件数一致アプリ',
            revision: '1',
            fields: [{ code: 'title', label: 'タイトル', type: 'text' }],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async () => [
            convertKintoneRecordToCanonical({
              $id: { type: '__ID__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '正常レコード' },
            }),
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
        {
          archiveCollectionId: 'c002',
          sourceCollectionId: '302',
          namespace: null,
          name: '期待件数未指定アプリ',
          isRoot: false,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: null,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c002',
            sourceSystem: 'kintone',
            sourceCollectionId: '302',
            namespace: null,
            name: '期待件数未指定アプリ',
            revision: '1',
            fields: [{ code: 'title', label: 'タイトル', type: 'text' }],
          },
          sourceSchema: { properties: {} },
          fetchRecords: async () => [
            convertKintoneRecordToCanonical({
              $id: { type: '__ID__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '関連レコード' },
            }),
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(entries));
    const files = unzipSync(zipBytes);
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(files['manifest.json']!))
    );

    expect(manifest.collections[0]?.status).toBe('complete_for_scope');
    expect(manifest.collections[1]?.status).toBe('complete_for_scope');
    expect(manifest.status).toBe('complete_for_scope');
    expect(manifest.warnings).toEqual([]);

    const readmeText = new TextDecoder().decode(files['README.md']!);
    expect(readmeText).toContain('## 閲覧方法');
    expect(readmeText).toContain('collections/*/records.sqlite');
    expect(readmeText).toContain(HERITA_VIEWER_NAME);
    expect(readmeText).toContain(`<${HERITA_VIEWER_URL}>`);
  });

  it('書き込み規則違反（キー欠落リレーションや未知フィールド型）を出力前に拒否する', async () => {
    const { entries } = createArchiveEntriesGenerator({
      archiveId: 'arc-test-invalid-rel',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.0.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '101',
          namespace: null,
          name: '案件管理',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 0,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '101',
            namespace: null,
            name: '案件管理',
            revision: '1',
            fields: [{ code: 'title', label: 'タイトル', type: 'text' }],
          },
          fetchRecords: async () => [],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [
        {
          id: 'r001',
          type: 'lookup',
          source: { archiveCollectionId: 'c001', fieldCode: 'customer_code' },
          targets: [
            {
              sourceSystemId: 's001',
              sourceCollectionId: '102',
              archiveCollectionId: null,
              status: 'not_included',
            },
          ],
        },
      ],
      excludedCollections: [],
    });

    await expect(streamToBytes(createUncompressedZipStream(entries))).rejects.toThrow(
      /must declare a key/
    );
  });

  it('2件目のコレクションに不正スキーマ・レイアウト・ビューがある場合、1件目の fetchRecords 実行前に事前拒否する', async () => {
    let firstFetched = false;
    const makeBaseParams = (overrides: {
      secondFieldType?: string;
      secondLayoutSectionKind?: string;
      secondViewOp?: string;
    }) =>
      createArchiveEntriesGenerator({
        archiveId: 'arc-test-preflight',
        generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.0.0' },
        source: {
          system: 'kintone',
          sourceSystemId: 's001',
          origin: 'https://example.cybozu.com',
          namespace: null,
          executedBy: { id: 'admin', code: 'admin', name: '管理者' },
        },
        rootArchiveCollectionId: 'c001',
        collections: [
          {
            archiveCollectionId: 'c001',
            sourceCollectionId: '101',
            namespace: null,
            name: '正常アプリ',
            isRoot: true,
            accessScope: 'full',
            sourceQuery: null,
            includeAttachments: false,
            schemaRevision: '1',
            expectedRecordCount: 0,
            normalizedSchema: {
              formatVersion: ARCHIVE_FORMAT_VERSION,
              archiveCollectionId: 'c001',
              sourceSystem: 'kintone',
              sourceCollectionId: '101',
              namespace: null,
              name: '正常アプリ',
              revision: '1',
              fields: [{ code: 'title', label: 'タイトル', type: 'text' }],
            },
            fetchRecords: async () => {
              firstFetched = true;
              return [];
            },
            downloadAttachment: async () => new Uint8Array(),
          },
          {
            archiveCollectionId: 'c002',
            sourceCollectionId: '102',
            namespace: null,
            name: '不正アプリ',
            isRoot: false,
            accessScope: 'full',
            sourceQuery: null,
            includeAttachments: false,
            schemaRevision: '1',
            expectedRecordCount: 0,
            normalizedSchema: {
              formatVersion: ARCHIVE_FORMAT_VERSION,
              archiveCollectionId: 'c002',
              sourceSystem: 'kintone',
              sourceCollectionId: '102',
              namespace: null,
              name: '不正アプリ',
              revision: '1',
              fields: [
                {
                  code: 'bad',
                  label: '不正',
                  type: (overrides.secondFieldType ?? 'text') as 'text',
                },
              ],
            },
            ...(overrides.secondLayoutSectionKind
              ? {
                  layout: {
                    formatVersion: ARCHIVE_FORMAT_VERSION,
                    archiveCollectionId: 'c002',
                    sections: [{ kind: overrides.secondLayoutSectionKind }] as never,
                  },
                }
              : {}),
            ...(overrides.secondViewOp
              ? {
                  views: {
                    formatVersion: ARCHIVE_FORMAT_VERSION,
                    archiveCollectionId: 'c002',
                    views: [
                      {
                        id: 'v1',
                        name: '不正ビュー',
                        kind: 'list',
                        fields: ['bad'],
                        filter: { op: overrides.secondViewOp, fieldCode: 'bad' } as never,
                      },
                    ],
                  },
                }
              : {}),
            fetchRecords: async () => [],
            downloadAttachment: async () => new Uint8Array(),
          },
        ],
        relations: [],
        excludedCollections: [],
      });

    await expect(
      streamToBytes(
        createUncompressedZipStream(makeBaseParams({ secondFieldType: 'unknown_type' }).entries)
      )
    ).rejects.toThrow(/unknown type/);
    expect(firstFetched).toBe(false);

    await expect(
      streamToBytes(
        createUncompressedZipStream(
          makeBaseParams({ secondLayoutSectionKind: 'future_section' }).entries
        )
      )
    ).rejects.toThrow(/unknown section kinds/);
    expect(firstFetched).toBe(false);

    await expect(
      streamToBytes(
        createUncompressedZipStream(makeBaseParams({ secondViewOp: 'regex_match' }).entries)
      )
    ).rejects.toThrow(/unknown filter operator/);
    expect(firstFetched).toBe(false);
  });

  it('record_id 不一致を拒否し、不正日時警告・本文/コメント/履歴格納・指定 timezone を反映する', async () => {
    // 1. record_id フィールド不一致の拒否
    const badIdGen = createArchiveEntriesGenerator({
      archiveId: 'arc-test-bad-id',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.0.0' },
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '101',
          namespace: null,
          name: '主キー不一致',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '101',
            namespace: null,
            name: '主キー不一致',
            revision: '1',
            fields: [{ code: '$id', label: 'ID', type: 'record_id' }],
          },
          fetchRecords: async () => [{ recordId: '1', fields: { $id: '999' } }],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedCollections: [],
    });
    await expect(streamToBytes(createUncompressedZipStream(badIdGen.entries))).rejects.toThrow(
      /differs from the primary key/
    );

    // 2. 指定 timezone・不正日時警告・body / comments / history 格納
    const okGen = createArchiveEntriesGenerator({
      archiveId: 'arc-test-rich',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.0.0' },
      timezone: 'America/New_York',
      source: {
        system: 'kintone',
        sourceSystemId: 's001',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '101',
          namespace: null,
          name: '付随データ検証',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          schemaRevision: '1',
          expectedRecordCount: 1,
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '101',
            namespace: null,
            name: '付随データ検証',
            revision: '1',
            fields: [
              { code: '$id', label: 'ID', type: 'record_id' },
              { code: 'due', label: '期限', type: 'datetime' },
            ],
          },
          fetchRecords: async () => [
            {
              recordId: '1',
              creator: { id: 'sato', code: 'sato', name: '佐藤 花子' },
              modifier: { id: 'suzuki', code: 'suzuki', name: '鈴木 太郎' },
              fields: { $id: '1', due: 'not-a-valid-datetime' },
              body: { format: 'markdown', content: '本文キーワード' },
              comments: [
                {
                  commentId: 'cm1',
                  author: { id: 'u1', code: 'u1', name: '佐藤' },
                  createdAt: '2026-05-01T09:00:00+09:00',
                  body: { format: 'text', content: 'コメント本文テスト' },
                },
              ],
              history: [
                {
                  eventId: 'ev1',
                  occurredAt: '2026-05-01T10:00:00+09:00',
                  kind: 'updated',
                  summary: '履歴サマリテスト',
                },
              ],
            },
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(okGen.entries));
    const files = unzipSync(zipBytes);
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(files['manifest.json']!))
    );
    expect(manifest.timezone).toBe('America/New_York');
    expect(manifest.warnings.some((w) => w.includes('日時値 1 件が規定形式'))).toBe(true);

    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');
    try {
      const sqliteBytes = files['collections/c001/records.sqlite']!;
      const ptr = sqlite3.wasm.allocFromTypedArray(sqliteBytes);
      sqlite3.capi.sqlite3_deserialize(
        db.pointer!,
        'main',
        ptr,
        sqliteBytes.byteLength,
        sqliteBytes.byteLength,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
      );
      expect(db.selectValue("SELECT body FROM records WHERE record_id = '1'")).toBe(
        '本文キーワード'
      );
      expect(
        JSON.parse(String(db.selectValue("SELECT creator_json FROM records WHERE record_id = '1'")))
      ).toEqual({ id: 'sato', code: 'sato', name: '佐藤 花子' });
      expect(
        JSON.parse(
          String(db.selectValue("SELECT modifier_json FROM records WHERE record_id = '1'"))
        )
      ).toEqual({ id: 'suzuki', code: 'suzuki', name: '鈴木 太郎' });
      expect(
        JSON.parse(
          String(db.selectValue("SELECT author_json FROM record_comments WHERE comment_id = 'cm1'"))
        )
      ).toEqual({ id: 'u1', code: 'u1', name: '佐藤' });
      expect(db.selectValue('SELECT COUNT(*) FROM record_comments')).toBe(1);
      expect(db.selectValue('SELECT COUNT(*) FROM record_history')).toBe(1);
      expect(
        db.exec({
          sql: "SELECT record_id FROM records_fts WHERE records_fts MATCH 'コメント本文'",
          returnValue: 'resultRows',
        })
      ).toEqual([['1']]);
    } finally {
      db.close();
    }

    // 3. @herita/archive-core のリーダー・全件検証で相互互換を確認
    const source = await ZipArchiveSource.fromBytes(zipBytes, 'rich.herita.zip');
    const opened = await openArchive(source);
    try {
      const report = await verifyArchiveSource(source);
      expect(report.status).toBe('valid');
      const col = opened.getCollection('c001');
      const stored = col?.reader.getRecordById('1');
      const comments = col?.reader.getCommentsForRecord('1') ?? [];
      expect(stored?.creator).toEqual({ id: 'sato', code: 'sato', name: '佐藤 花子' });
      expect(stored?.modifier).toEqual({ id: 'suzuki', code: 'suzuki', name: '鈴木 太郎' });
      expect(comments[0]?.author).toEqual({ id: 'u1', code: 'u1', name: '佐藤' });
    } finally {
      opened.close();
    }
  });

  it('添付ファイルが ATTACHMENT_SHARD_THRESHOLD 以上の場合にバケットサブディレクトリへ自動シャーディングする', async () => {
    const count = ATTACHMENT_SHARD_THRESHOLD + 1;
    const payload = new Uint8Array([0x61]);
    const fileList = Array.from({ length: count }, (_, idx) => ({
      sourceFileId: `fk-${idx}`,
      name: `doc-${idx}.txt`,
      mimeType: 'text/plain',
      sizeBytes: payload.byteLength,
    }));

    const gen = createArchiveEntriesGenerator({
      archiveId: 'arc_shard_e2e',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.1.0' },
      timezone: 'Asia/Tokyo',
      source: {
        system: 'kintone',
        sourceSystemId: 'example.cybozu.com',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '701',
          namespace: null,
          name: '大量添付アプリ',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: true,
          expectedRecordCount: 1,
          schemaRevision: '1',
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '701',
            namespace: null,
            name: '大量添付アプリ',
            revision: '1',
            fields: [
              { code: '$id', label: 'レコードID', type: 'record_id' },
              { code: 'files', label: '添付ファイル', type: 'file' },
            ],
          },
          sourceSchema: { fields: {} },
          fetchRecords: async () => [
            {
              recordId: '1',
              fields: { $id: '1', files: fileList },
            },
          ],
          downloadAttachment: async () => payload,
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(gen.entries));
    const files = unzipSync(zipBytes);
    const manifest = ArchiveManifestSchema.parse(
      JSON.parse(new TextDecoder().decode(files['manifest.json']!))
    );
    const checksums = ArchiveChecksumsFileSchema.parse(
      JSON.parse(new TextDecoder().decode(files['checksums.json']!))
    );
    const readme = new TextDecoder().decode(files['README.md']!);

    expect(manifest.formatVersion).toBe('1.1.0');
    expect(readme).toContain('https://herita.dev');
    expect(HERITA_VIEWER_URL).toBe('https://herita.dev');

    const firstPath = 'collections/c001/attachments/000/att000001_doc-0.txt';
    const boundaryPath = `collections/c001/attachments/000/att001000_doc-${ATTACHMENT_SHARD_THRESHOLD - 1}.txt`;
    const lastPath = `collections/c001/attachments/001/att001001_doc-${count - 1}.txt`;
    expect(files[firstPath]).toEqual(payload);
    expect(files[boundaryPath]).toEqual(payload);
    expect(files[lastPath]).toEqual(payload);
    expect(checksums.entries[firstPath]).toBeDefined();
    expect(checksums.entries[boundaryPath]).toBeDefined();
    expect(checksums.entries[lastPath]).toBeDefined();

    const sqlite3 = await loadSqlite3();
    const db = new sqlite3.oo1.DB(':memory:', 'c');
    try {
      const sqliteBytes = files['collections/c001/records.sqlite']!;
      const ptr = sqlite3.wasm.allocFromTypedArray(sqliteBytes);
      sqlite3.capi.sqlite3_deserialize(
        db.pointer!,
        'main',
        ptr,
        sqliteBytes.byteLength,
        sqliteBytes.byteLength,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
      );
      expect(db.selectValue('SELECT COUNT(*) FROM attachments')).toBe(count);
      expect(
        db.selectValue("SELECT archive_path FROM attachments WHERE attachment_id = 'att000001'")
      ).toBe(firstPath);
      expect(
        db.selectValue("SELECT archive_path FROM attachments WHERE attachment_id = 'att001000'")
      ).toBe(boundaryPath);
      expect(
        db.selectValue("SELECT archive_path FROM attachments WHERE attachment_id = 'att001001'")
      ).toBe(lastPath);
      expect(
        db.selectValue("SELECT mime_type FROM attachments WHERE attachment_id = 'att000001'")
      ).toBe('text/plain');
    } finally {
      db.close();
    }
  });

  it('外部リンク添付（externalUrl）と通常添付が混在してもIDずれせず external として記録し complete_for_scope を維持する', async () => {
    const payload = new TextEncoder().encode('local-file');
    const downloadedKeys: Array<string | null> = [];

    const gen = createArchiveEntriesGenerator({
      archiveId: 'arc_external_att_e2e',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.1.0' },
      timezone: 'Asia/Tokyo',
      source: {
        system: 'kintone',
        sourceSystemId: 'example.cybozu.com',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '702',
          namespace: null,
          name: '外部リンク混在',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: true,
          expectedRecordCount: 1,
          schemaRevision: '1',
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '702',
            namespace: null,
            name: '外部リンク混在',
            revision: '1',
            fields: [
              { code: '$id', label: 'レコードID', type: 'record_id' },
              { code: 'files', label: '添付', type: 'file' },
            ],
          },
          sourceSchema: { fields: {} },
          fetchRecords: async () => [
            {
              recordId: '1',
              fields: {
                $id: '1',
                files: [
                  {
                    sourceFileId: null,
                    name: 'Google Drive 設計書',
                    externalUrl: 'https://drive.example.com/file/1',
                  },
                  {
                    sourceFileId: 'fk-local',
                    name: 'local.txt',
                    mimeType: 'text/plain',
                    sizeBytes: payload.byteLength,
                  },
                ],
              },
            },
          ],
          downloadAttachment: async (ref) => {
            downloadedKeys.push(ref.sourceFileId);
            return payload;
          },
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(gen.entries));
    expect(downloadedKeys).toEqual(['fk-local']);

    const source = await ZipArchiveSource.fromBytes(zipBytes, 'external.herita.zip');
    const opened = await openArchive(source);
    try {
      const report = await verifyArchiveSource(source);
      expect(report.status).toBe('valid');
      expect(opened.manifest.status).toBe('complete_for_scope');
      const col = opened.getCollection('c001');
      const stored = col?.reader.getRecordById('1');
      const storedFiles = stored?.fields.files as Array<{ attachmentId?: string; name: string }>;
      expect(storedFiles.map((f) => f.attachmentId)).toEqual(['att000001', 'att000002']);
      const atts = col?.reader.getAttachmentsForRecord('1') ?? [];
      expect(atts).toHaveLength(2);
      expect(atts[0]).toMatchObject({
        attachmentId: 'att000001',
        status: 'external',
        archivePath: null,
        externalUrl: 'https://drive.example.com/file/1',
      });
      expect(atts[1]).toMatchObject({
        attachmentId: 'att000002',
        status: 'saved',
        archivePath: 'collections/c001/attachments/att000002_local.txt',
      });
    } finally {
      opened.close();
    }
  });

  it('kintoneカレンダービューを kind=calendar + dateFieldCode として正規化 views.json へ出力できる', async () => {
    const fields = [
      { code: '$id', label: 'レコードID', type: 'record_id' as const, sourceType: '__ID__' },
      { code: 'title', label: '件名', type: 'text' as const, sourceType: 'SINGLE_LINE_TEXT' },
      { code: 'deadline', label: '期限', type: 'date' as const, sourceType: 'DATE' },
    ];
    const views = convertKintoneViewsToNormalized(
      'c001',
      {
        views: {
          一覧: { id: '1', type: 'LIST', index: '0', fields: ['title', 'deadline'] },
          スケジュール: {
            id: '2',
            type: 'CALENDAR',
            index: '1',
            date: 'deadline',
            title: 'title',
            sort: 'deadline asc',
          },
        },
      },
      fields
    );

    const gen = createArchiveEntriesGenerator({
      archiveId: 'arc_calendar_view_e2e',
      generator: { name: ARCHIVE_GENERATOR_NAME, version: '2.1.0' },
      timezone: 'Asia/Tokyo',
      source: {
        system: 'kintone',
        sourceSystemId: 'example.cybozu.com',
        origin: 'https://example.cybozu.com',
        namespace: null,
        executedBy: { id: 'admin', code: 'admin', name: '管理者' },
      },
      rootArchiveCollectionId: 'c001',
      collections: [
        {
          archiveCollectionId: 'c001',
          sourceCollectionId: '703',
          namespace: null,
          name: 'スケジュール管理',
          isRoot: true,
          accessScope: 'full',
          sourceQuery: null,
          includeAttachments: false,
          expectedRecordCount: 1,
          schemaRevision: '1',
          normalizedSchema: {
            formatVersion: ARCHIVE_FORMAT_VERSION,
            archiveCollectionId: 'c001',
            sourceSystem: 'kintone',
            sourceCollectionId: '703',
            namespace: null,
            name: 'スケジュール管理',
            revision: '1',
            fields,
          },
          sourceSchema: { fields: {} },
          views,
          fetchRecords: async () => [
            convertKintoneRecordToCanonical({
              $id: { type: '__ID__', value: '1' },
              title: { type: 'SINGLE_LINE_TEXT', value: '定例会議' },
              deadline: { type: 'DATE', value: '2026-12-20' },
            }),
          ],
          downloadAttachment: async () => new Uint8Array(),
        },
      ],
      relations: [],
      excludedCollections: [],
    });

    const zipBytes = await streamToBytes(createUncompressedZipStream(gen.entries));
    const files = unzipSync(zipBytes);
    const viewsBytes = files['collections/c001/views.json'];
    expect(viewsBytes).toBeDefined();
    const parsedViews = NormalizedViewsFileSchema.parse(
      JSON.parse(new TextDecoder().decode(viewsBytes))
    );
    expect(parsedViews.views).toHaveLength(2);
    expect(parsedViews.views[0]).toMatchObject({
      name: '一覧',
      kind: 'list',
      isDefault: true,
      fields: ['title', 'deadline'],
    });
    expect(parsedViews.views[1]).toMatchObject({
      name: 'スケジュール',
      kind: 'calendar',
      fields: ['title', 'deadline'],
      dateFieldCode: 'deadline',
      sort: [{ fieldCode: 'deadline', direction: 'asc' }],
    });
    expect(parsedViews.views[1]?.isDefault).toBeUndefined();
  });
});
