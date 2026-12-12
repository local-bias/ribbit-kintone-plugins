import {
  analyzePdfForMapping,
  type PdfAcroFormField,
  type PdfPageDimension,
} from '@/lib/ai/pdf-analyzer';

export type RenderedPdfPage = {
  pageIndex: number;
  widthMm: number;
  heightMm: number;
  imageUrl: string | null;
};

export type LoadedPdfBackdrop = {
  pageCount: number;
  pages: RenderedPdfPage[];
  acroFormFields: PdfAcroFormField[];
  /** 背景画像ラスタライズに失敗した場合の警告文言 */
  renderWarning: string | null;
  /** Object URL を解放するクリーンアップ関数 */
  dispose: () => void;
};

/**
 * 下敷き PDF バイナリからページ寸法・AcroForm 欄・高解像度プレビュー画像（Object URL）を生成する。
 * ラスタライズに失敗しても寸法・AcroForm 情報と警告文言を返して編集を継続可能にする。
 */
export const loadPdfBackdrop = async (
  pdfBytes: Uint8Array,
  options?: { scale?: number; maxRenderPages?: number }
): Promise<LoadedPdfBackdrop> => {
  const scale = options?.scale ?? 2;
  const maxRenderPages = options?.maxRenderPages ?? 20;

  const analyzed = await analyzePdfForMapping({
    pdfBytes,
    includePageImages: false,
  });

  const blobUrls: string[] = [];
  const imageUrls: Array<string | null> = analyzed.pages.map(() => null);
  let renderWarning: string | null = null;

  if (analyzed.pageCount > 0) {
    try {
      const { pdf2img } = await import(/* webpackMode: "eager" */ '@pdfme/converter');
      const endIndex = Math.max(0, Math.min(analyzed.pageCount, maxRenderPages) - 1);
      const buffers = await pdf2img(pdfBytes.slice(), {
        scale,
        imageType: 'png',
        range: {
          start: 0,
          end: endIndex,
        },
      });
      buffers.forEach((buf, idx) => {
        const blob = new Blob([new Uint8Array(buf)], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        blobUrls.push(url);
        imageUrls[idx] = url;
      });
    } catch (error) {
      renderWarning = `下敷き PDF の背景画像描画に失敗しました（用紙寸法枠で編集を続行できます）: ${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  const pages: RenderedPdfPage[] = analyzed.pages.map((dim: PdfPageDimension, idx: number) => ({
    pageIndex: dim.pageIndex,
    widthMm: dim.widthMm,
    heightMm: dim.heightMm,
    imageUrl: imageUrls[idx] ?? null,
  }));

  return {
    pageCount: analyzed.pageCount,
    pages,
    acroFormFields: analyzed.acroFormFields,
    renderWarning,
    dispose: () => {
      for (const url of blobUrls) {
        URL.revokeObjectURL(url);
      }
    },
  };
};
