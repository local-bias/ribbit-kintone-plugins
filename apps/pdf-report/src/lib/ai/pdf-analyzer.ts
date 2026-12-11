import { PDFCheckBox, PDFDocument, PDFDropdown, PDFRadioGroup, PDFTextField } from '@pdfme/pdf-lib';

const PT_TO_MM = 25.4 / 72;

export type PdfPageDimension = {
  pageIndex: number;
  widthMm: number;
  heightMm: number;
};

export type PdfAcroFormField = {
  name: string;
  fieldType: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'other';
  pageIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
};

export type AnalyzedPdf = {
  pageCount: number;
  pages: PdfPageDimension[];
  acroFormFields: PdfAcroFormField[];
  /** 先頭最大2ページ分のPNGデータ（Vision対応AI向け） */
  pageImagesPng: Uint8Array[];
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * PDF バイナリからページ寸法(mm)・AcroFormフィールド座標(左上原点mm)・任意でページPNG画像を抽出する。
 * AIマッピング提案の入力データとして利用する。
 */
export const analyzePdfForMapping = async (params: {
  pdfBytes: Uint8Array;
  includePageImages: boolean;
  maxPagesForImages?: number;
}): Promise<AnalyzedPdf> => {
  const { pdfBytes, includePageImages, maxPagesForImages = 2 } = params;

  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const rawPages = pdfDoc.getPages();
  const pageCount = rawPages.length;

  const pages: PdfPageDimension[] = rawPages.map((page, pageIndex) => {
    const { width, height } = page.getSize();
    return {
      pageIndex,
      widthMm: round2(width * PT_TO_MM),
      heightMm: round2(height * PT_TO_MM),
    };
  });

  // ページ参照 → インデックスの逆引きテーブル
  const pageRefToIndex = new Map<string, number>();
  rawPages.forEach((page, index) => {
    pageRefToIndex.set(page.ref.toString(), index);
  });

  const acroFormFields: PdfAcroFormField[] = [];
  try {
    const form = pdfDoc.getForm();
    for (const field of form.getFields()) {
      const name = field.getName();
      let fieldType: PdfAcroFormField['fieldType'] = 'other';
      if (field instanceof PDFTextField) fieldType = 'text';
      else if (field instanceof PDFCheckBox) fieldType = 'checkbox';
      else if (field instanceof PDFRadioGroup) fieldType = 'radio';
      else if (field instanceof PDFDropdown) fieldType = 'dropdown';

      const widgets = field.acroField.getWidgets();
      for (const widget of widgets) {
        const rect = widget.getRectangle();
        const pageRef = widget.P();
        const pageIndex = pageRef ? (pageRefToIndex.get(pageRef.toString()) ?? 0) : 0;
        const pageSize = rawPages[pageIndex]?.getSize() ?? { width: 595.28, height: 841.89 };

        // PDF座標系(左下原点pt) → pdfme座標系(左上原点mm)
        const xMm = round2(rect.x * PT_TO_MM);
        const yMm = round2((pageSize.height - rect.y - rect.height) * PT_TO_MM);
        const widthMm = round2(rect.width * PT_TO_MM);
        const heightMm = round2(rect.height * PT_TO_MM);

        if (widthMm > 0 && heightMm > 0) {
          acroFormFields.push({
            name,
            fieldType,
            pageIndex,
            xMm: Math.max(0, xMm),
            yMm: Math.max(0, yMm),
            widthMm,
            heightMm,
          });
        }
      }
    }
  } catch {
    // AcroForm を持たない通常PDFではスキップ
  }

  let pageImagesPng: Uint8Array[] = [];
  if (includePageImages && pageCount > 0) {
    try {
      const { pdf2img } = await import(/* webpackMode: "eager" */ '@pdfme/converter');
      const endIndex = Math.max(0, Math.min(pageCount, maxPagesForImages) - 1);
      const buffers = await pdf2img(pdfBytes.slice(), {
        scale: 1.5,
        imageType: 'png',
        range: {
          start: 0,
          end: endIndex,
        },
      });
      pageImagesPng = buffers.map((buf) => new Uint8Array(buf));
    } catch {
      // 画像レンダリング失敗時も構造情報のみで継続可能にする
      pageImagesPng = [];
    }
  }

  return {
    pageCount,
    pages,
    acroFormFields,
    pageImagesPng,
  };
};
