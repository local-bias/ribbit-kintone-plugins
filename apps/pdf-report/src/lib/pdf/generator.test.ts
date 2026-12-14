import { PDFDocument } from '@pdfme/pdf-lib';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  buildBulkOutputFileName,
  buildPdfZip,
  detectSupportedPdfImageMime,
  mergePdfDocuments,
  splitRecordsIntoParts,
} from './generator';

const createDummyPdf = async (pageCount: number): Promise<Uint8Array> => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    doc.addPage([200, 300]);
  }
  return doc.save();
};

describe('generator utilities', () => {
  it('mergePdfDocuments が複数PDFを正しいページ数で結合する', async () => {
    const pdf1 = await createDummyPdf(1);
    const pdf2 = await createDummyPdf(2);

    const merged = await mergePdfDocuments([pdf1, pdf2]);
    const loaded = await PDFDocument.load(merged);
    expect(loaded.getPageCount()).toBe(3);
  });

  it('buildPdfZip が同名ファイル重複を連番回避しつつZIP化する', () => {
    const zipBytes = buildPdfZip([
      { fileName: 'invoice.pdf', bytes: new Uint8Array([1, 2, 3]) },
      { fileName: 'invoice.pdf', bytes: new Uint8Array([4, 5, 6]) },
    ]);
    const extracted = unzipSync(zipBytes);
    expect(Object.keys(extracted).sort()).toEqual(['invoice.pdf', 'invoice_2.pdf']);
    expect(Array.from(extracted['invoice.pdf'] ?? [])).toEqual([1, 2, 3]);
    expect(Array.from(extracted['invoice_2.pdf'] ?? [])).toEqual([4, 5, 6]);
  });

  it('detectSupportedPdfImageMime がマジックバイトで PNG/JPEG のみを正しく判定する', () => {
    expect(
      detectSupportedPdfImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe('image/png');
    expect(detectSupportedPdfImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      'image/jpeg'
    );
    expect(detectSupportedPdfImageMime(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull();
  });

  it('splitRecordsIntoParts が指定件数ごとにパート分割し開始・終了件目を付与する', () => {
    const records = Array.from({ length: 2500 }, (_, i) => i + 1);
    const parts = splitRecordsIntoParts(records, 1000);

    expect(parts).toHaveLength(3);
    expect(parts[0]).toMatchObject({
      partIndex: 1,
      totalParts: 3,
      startNumber: 1,
      endNumber: 1000,
    });
    expect(parts[0]?.records).toHaveLength(1000);
    expect(parts[1]).toMatchObject({
      partIndex: 2,
      totalParts: 3,
      startNumber: 1001,
      endNumber: 2000,
    });
    expect(parts[2]).toMatchObject({
      partIndex: 3,
      totalParts: 3,
      startNumber: 2001,
      endNumber: 2500,
    });
    expect(parts[2]?.records).toHaveLength(500);

    expect(splitRecordsIntoParts([], 1000)).toEqual([]);
    expect(splitRecordsIntoParts([1, 2, 3], 1000)).toHaveLength(1);
    expect(splitRecordsIntoParts([1, 2], Number.NaN)).toHaveLength(2);
  });

  it('mergePdfDocuments が AbortSignal 中断時に即座に停止する', async () => {
    const pdf1 = await createDummyPdf(1);
    const pdf2 = await createDummyPdf(1);
    const controller = new AbortController();
    controller.abort();

    await expect(mergePdfDocuments([pdf1, pdf2], controller.signal)).rejects.toThrow();
  });

  it('buildBulkOutputFileName が単一パート時は従来通り、複数パート時は _partN を自動付与する', () => {
    const now = new Date(2026, 11, 14);

    // 単一パートは連番なし
    expect(
      buildBulkOutputFileName({
        mode: 'zip',
        zipFileNameTemplate: '{{$templateName}}_{{$today}}.zip',
        templateName: '請求書',
        now,
        partIndex: 1,
        totalParts: 1,
      })
    ).toBe('請求書_20261214.zip');

    // 複数パート（ZIP / 結合PDF・逆拡張子テンプレートや末尾空白も含む）
    expect(
      buildBulkOutputFileName({
        mode: 'zip',
        zipFileNameTemplate: '{{$templateName}}_{{$today}}.pdf ',
        templateName: '請求書',
        now,
        partIndex: 2,
        totalParts: 3,
      })
    ).toBe('請求書_20261214_part2.zip');

    expect(
      buildBulkOutputFileName({
        mode: 'merged',
        zipFileNameTemplate: '{{$templateName}}_{{$today}}.zip ',
        templateName: '請求書',
        now,
        partIndex: 2,
        totalParts: 3,
      })
    ).toBe('請求書_20261214_part2.pdf');

    // テンプレート側で {{$part}} を明示している場合は単一パートでも展開され、複数パートで重複付与されない
    expect(
      buildBulkOutputFileName({
        mode: 'zip',
        zipFileNameTemplate: '{{$templateName}}_{{$part}}of{{$totalParts}}.zip',
        templateName: '請求書',
        now,
        partIndex: 1,
        totalParts: 1,
      })
    ).toBe('請求書_1of1.zip');

    expect(
      buildBulkOutputFileName({
        mode: 'zip',
        zipFileNameTemplate: '{{$templateName}}_{{$part}}of{{$totalParts}}.zip',
        templateName: '請求書',
        now,
        partIndex: 1,
        totalParts: 2,
      })
    ).toBe('請求書_1of2.zip');

    // 長大ファイル名でも _partN と拡張子が切り捨てられず、パート間で衝突しない
    const longName = 'あ'.repeat(200);
    const longPart1 = buildBulkOutputFileName({
      mode: 'zip',
      zipFileNameTemplate: '{{$templateName}}.zip',
      templateName: longName,
      now,
      partIndex: 1,
      totalParts: 2,
    });
    const longPart2 = buildBulkOutputFileName({
      mode: 'zip',
      zipFileNameTemplate: '{{$templateName}}.zip',
      templateName: longName,
      now,
      partIndex: 2,
      totalParts: 2,
    });
    expect(longPart1.endsWith('_part1.zip')).toBe(true);
    expect(longPart2.endsWith('_part2.zip')).toBe(true);
    expect(longPart1).not.toBe(longPart2);
  });
});
