import { describe, expect, it } from 'vitest';
import {
  createEmptyReportTemplateDocument,
  parseReportTemplateDocument,
  serializeReportTemplateDocument,
  toPdfmeTemplate,
} from './report-template';

describe('report-template schema', () => {
  it('空文字をパースすると空テンプレートを返す', () => {
    const result = parseReportTemplateDocument('   ');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.version).toBe(1);
      expect(result.document.blankPage.width).toBe(210);
      expect(result.document.blankPage.height).toBe(297);
    }
  });

  it('シリアライズと再パースで内容が往復一致する', () => {
    const doc = createEmptyReportTemplateDocument();
    doc.bindings.push({
      schemaName: 'customer_name',
      sourceType: 'field',
      fieldCode: '顧客名',
      subtableCode: '',
      subtableColumnCode: '',
      systemKey: 'pageOfTotal',
      format: {
        kind: 'text',
        thousandsSeparator: true,
        decimalPlaces: null,
        roundingMode: 'round',
        prefix: '',
        suffix: ' 御中',
        dateFormat: 'yyyy/MM/dd',
        pageNumberTemplate: '{{page}} / {{totalPages}}',
        arraySeparator: '、',
        attachmentIndex: 0,
      },
    });
    const json = serializeReportTemplateDocument(doc);
    const restored = parseReportTemplateDocument(json);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.document).toEqual(doc);
    }
  });

  it('不正なJSONに対して ok: false を返す', () => {
    const result = parseReportTemplateDocument('{ broken json');
    expect(result.ok).toBe(false);
  });

  it('toPdfmeTemplate がベースPDF有無で適切な basePdf を切り替える', () => {
    const doc = createEmptyReportTemplateDocument();
    const blankTemplate = toPdfmeTemplate(doc, null);
    expect(typeof blankTemplate.basePdf).toBe('object');

    const pdfBytes = new Uint8Array([37, 80, 68, 70]);
    const overlayTemplate = toPdfmeTemplate(doc, pdfBytes);
    expect(overlayTemplate.basePdf).toStrictEqual(pdfBytes);
  });
});
