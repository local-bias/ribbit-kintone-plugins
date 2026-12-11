import { PDFDocument } from '@pdfme/pdf-lib';
import { describe, expect, it } from 'vitest';
import { analyzePdfForMapping } from './pdf-analyzer';

describe('pdf-analyzer', () => {
  it('PDFのページ寸法(mm)とAcroFormフィールドの左上原点座標(mm)を抽出する', async () => {
    const doc = await PDFDocument.create();
    // A4 相当 (595.28 x 841.89 pt)
    const page = doc.addPage([595.28, 841.89]);
    const form = doc.getForm();
    const textField = form.createTextField('customer_name');
    textField.addToPage(page, { x: 56.69, y: 700, width: 200, height: 28.35 });

    const bytes = await doc.save();
    const analyzed = await analyzePdfForMapping({
      pdfBytes: bytes,
      includePageImages: false,
    });

    expect(analyzed.pageCount).toBe(1);
    expect(analyzed.pages[0]?.widthMm).toBeCloseTo(210, 0);
    expect(analyzed.pages[0]?.heightMm).toBeCloseTo(297, 0);
    expect(analyzed.acroFormFields).toHaveLength(1);
    expect(analyzed.acroFormFields[0]?.name).toBe('customer_name');
    expect(analyzed.acroFormFields[0]?.fieldType).toBe('text');
    expect(analyzed.acroFormFields[0]?.xMm).toBeCloseTo(20, 0);
    expect(analyzed.acroFormFields[0]?.heightMm).toBeCloseTo(10, 0);
  });
});
