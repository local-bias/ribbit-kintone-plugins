import { PDFDocument } from '@pdfme/pdf-lib';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildPdfZip, detectSupportedPdfImageMime, mergePdfDocuments } from './generator';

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
});
