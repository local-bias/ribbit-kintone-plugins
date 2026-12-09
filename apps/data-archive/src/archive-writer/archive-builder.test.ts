import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  ARCHIVE_FORMAT_VERSION,
  ArchiveChecksumsFileSchema,
  ArchiveManifestSchema,
  ArchiveRelationsFileSchema,
  NormalizedLayoutFileSchema,
  NormalizedViewsFileSchema,
  SQLITE_APPLICATION_ID,
  SQLITE_USER_VERSION,
} from '../archive-format';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '../lib/viewer';
import { ARCHIVE_GENERATOR_NAME, createArchiveEntriesGenerator } from './archive-builder';
import { sha256Hex } from './checksum';
import {
  convertKintoneLayoutToNormalized,
  convertKintoneRecordToCanonical,
  convertKintoneViewsToNormalized,
  type RawKintoneRecord,
} from './kintone-normalizer';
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
  });
});

describe('archive-builder E2E (herita v1.0.0)', () => {
  it('複数コレクション・サブテーブル・同名添付・一部失敗・正規化layout/views・artifactsを含むアーカイブを無圧縮ZIP+SQLiteで生成し検証できる', async () => {
    const pdfA = new TextEncoder().encode('%PDF-1.4 sample invoice A');
    const pdfB = new TextEncoder().encode('%PDF-1.4 sample invoice B');

    const c1Fields = [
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
          queryCondition: null,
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
          queryCondition: null,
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
          source: { collectionId: 'c001', fieldCode: 'customer_code' },
          target: {
            sourceSystemId: 's001',
            sourceCollectionId: '102',
            fieldCode: 'customer_code',
          },
          targetArchiveCollectionId: 'c002',
          status: 'included',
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
    expect(manifest.status).toBe('partial');
    expect(manifest.collections).toHaveLength(2);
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
        sql: 'SELECT attachment_id, status, archive_path, source_file_id FROM attachments ORDER BY attachment_id',
        returnValue: 'resultRows',
      });
      expect(attRows).toEqual([
        ['att000001', 'saved', 'collections/c001/attachments/att000001_見積書.pdf', 'fk-1'],
        ['att000002', 'saved', 'collections/c001/attachments/att000002_見積書.pdf', 'fk-2'],
        ['att000003', 'failed', null, 'fk-fail'],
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
          queryCondition: null,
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
          queryCondition: null,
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
          queryCondition: null,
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
});
