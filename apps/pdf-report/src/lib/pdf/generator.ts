import { downloadFile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { Font } from '@pdfme/common';
import { generate } from '@pdfme/generator';
import { PDFDocument } from '@pdfme/pdf-lib';
import { zipSync } from 'fflate';
import { type ExternalTableRowsMap, resolveReferenceTablesForRecords } from '@/lib/reference-table';
import type { LoadedTemplateAsset } from '@/lib/template-repository';
import type { FontConfig } from '@/schema/plugin-config';
import { resolvePdfmeFonts } from './font-loader';
import { makeUniqueFileName, renderFileNameTemplate } from './formatter';
import { buildRecordPagePlans, type ImageDataUrlResolver } from './paginator';
import { pdfmePlugins } from './plugins';

export type BulkOutputMode = 'zip' | 'merged';

export type BulkProgress = {
  current: number;
  total: number;
  recordId: string;
  phase: 'generating' | 'packaging';
};

const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
};

/**
 * バイナリの先頭マジックバイトから pdfme が直接埋め込み可能な画像形式（PNG / JPEG）を判定する。
 */
export const detectSupportedPdfImageMime = (
  bytes: Uint8Array
): 'image/png' | 'image/jpeg' | null => {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
};

const convertRasterBlobToPngDataUrl = async (blob: Blob): Promise<string | null> => {
  if (
    typeof createImageBitmap !== 'function' ||
    typeof document === 'undefined' ||
    blob.type === 'image/svg+xml'
  ) {
    return null;
  }
  try {
    const bitmap = await createImageBitmap(blob);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0);
      return canvas.toDataURL('image/png');
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
};

/**
 * kintone 添付ファイルの fileKey から pdfme 埋め込み可能な PNG / JPEG の Data URL を取得する。
 * PNG / JPEG はマジックバイト判定でそのまま採用し、WebP / GIF 等のラスター画像は Canvas で PNG 変換する。
 * 非対応形式（SVG 等）や変換失敗時は null を返して PDF 生成全体をクラッシュさせない。
 */
export const createKintoneImageResolver = (guestSpaceId?: string): ImageDataUrlResolver => {
  const cache = new Map<string, Promise<string | null>>();
  return (fileKey: string) => {
    const hit = cache.get(fileKey);
    if (hit) return hit;

    const promise = (async () => {
      try {
        const blob = await downloadFile({ fileKey, guestSpaceId });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const directMime = detectSupportedPdfImageMime(bytes);
        if (directMime) {
          return `data:${directMime};base64,${uint8ArrayToBase64(bytes)}`;
        }
        if (blob.type.startsWith('image/') && blob.type !== 'image/svg+xml') {
          return await convertRasterBlobToPngDataUrl(blob);
        }
        return null;
      } catch {
        return null;
      }
    })();
    cache.set(fileKey, promise);
    return promise;
  };
};

/**
 * 複数の PDF バイナリを 1 本の PDF に結合する。
 */
export const mergePdfDocuments = async (pdfList: readonly Uint8Array[]): Promise<Uint8Array> => {
  if (pdfList.length === 0) {
    throw new Error('結合対象のPDFがありません');
  }
  if (pdfList.length === 1 && pdfList[0]) {
    return pdfList[0];
  }

  const merged = await PDFDocument.create();
  for (const bytes of pdfList) {
    const src = await PDFDocument.load(bytes);
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    for (const page of copied) {
      merged.addPage(page);
    }
  }
  return merged.save();
};

/**
 * 複数の PDF エントリから ZIP バイナリを生成する（PDFは既に圧縮済みのためStoreモードで高速化）。
 */
export const buildPdfZip = (
  entries: ReadonlyArray<{ fileName: string; bytes: Uint8Array }>
): Uint8Array => {
  const files: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();
  for (const entry of entries) {
    const uniqueName = makeUniqueFileName(entry.fileName, usedNames);
    files[uniqueName] = entry.bytes;
  }
  return zipSync(files, { level: 0 });
};

/**
 * 1 レコード分の帳票 PDF をクライアント完結で生成する。
 */
export const generateRecordPdf = async (params: {
  asset: LoadedTemplateAsset;
  record: kintoneAPI.RecordData;
  recordId: string;
  appId: string;
  font: Font;
  primaryFontName: string;
  now?: Date;
  resolveImage?: ImageDataUrlResolver;
  externalTableRows?: ExternalTableRowsMap;
}): Promise<Uint8Array> => {
  const {
    asset,
    record,
    recordId,
    appId,
    font,
    primaryFontName,
    now,
    resolveImage,
    externalTableRows,
  } = params;

  const availableFontNames = new Set(Object.keys(font));
  const effectivePrimaryFontName =
    asset.document.fontName && availableFontNames.has(asset.document.fontName)
      ? asset.document.fontName
      : availableFontNames.has(primaryFontName)
        ? primaryFontName
        : (Object.keys(font)[0] ?? primaryFontName);

  const plans = await buildRecordPagePlans({
    document: asset.document,
    record,
    recordId,
    appId,
    templateName: asset.name,
    basePdfBytes: asset.basePdfBytes,
    continuationPdfBytes: asset.continuationPdfBytes,
    primaryFontName: effectivePrimaryFontName,
    availableFontNames,
    now,
    resolveImage,
    externalTableRows,
  });

  const pagePdfs: Uint8Array[] = [];
  for (const plan of plans) {
    const pdfBytes = await generate({
      template: plan.template,
      inputs: [plan.input],
      plugins: pdfmePlugins,
      options: { font },
    });
    pagePdfs.push(pdfBytes);
  }

  return mergePdfDocuments(pagePdfs);
};

/**
 * 複数レコードを一括で PDF 生成し、ZIP または 1 本の結合 PDF として出力する。
 * AbortSignal によるキャンセルと進捗通知に対応。
 */
export const generateBulkReport = async (params: {
  asset: LoadedTemplateAsset;
  records: readonly kintoneAPI.RecordData[];
  appId: string;
  mode: BulkOutputMode;
  fileNameTemplate: string;
  zipFileNameTemplate: string;
  fontConfig: FontConfig;
  guestSpaceId?: string;
  signal?: AbortSignal;
  onProgress?: (progress: BulkProgress) => void;
}): Promise<{ fileName: string; bytes: Uint8Array; mimeType: string; count: number }> => {
  const {
    asset,
    records,
    appId,
    mode,
    fileNameTemplate,
    zipFileNameTemplate,
    fontConfig,
    guestSpaceId,
    signal,
    onProgress,
  } = params;

  if (records.length === 0) {
    throw new Error('出力対象のレコードがありません');
  }

  signal?.throwIfAborted();

  const { font, primaryFontName } = await resolvePdfmeFonts({
    fontConfig,
    customFontBytes: asset.customFontBytes,
    customFontName: asset.customFontName,
  });

  // テンプレート内で参照されている関連レコード一覧があれば、全レコード分をバッチ解決
  const externalTableRowsList = await resolveReferenceTablesForRecords({
    appId,
    document: asset.document,
    records,
    guestSpaceId,
    signal,
  });

  const resolveImage = createKintoneImageResolver(guestSpaceId);
  const now = new Date();
  const entries: Array<{ fileName: string; bytes: Uint8Array }> = [];

  for (let i = 0; i < records.length; i += 1) {
    signal?.throwIfAborted();
    const record = records[i];
    if (!record) continue;
    const idField = record.$id;
    const recordId =
      idField && (typeof idField.value === 'string' || typeof idField.value === 'number')
        ? String(idField.value)
        : String(i + 1);

    onProgress?.({
      current: i + 1,
      total: records.length,
      recordId,
      phase: 'generating',
    });

    const bytes = await generateRecordPdf({
      asset,
      record,
      recordId,
      appId,
      font,
      primaryFontName,
      now,
      resolveImage,
      externalTableRows: externalTableRowsList[i],
    });

    const fileName = renderFileNameTemplate({
      template: fileNameTemplate,
      record,
      recordId,
      templateName: asset.name,
      now,
      defaultExtension: '.pdf',
    });

    entries.push({ fileName, bytes });
  }

  signal?.throwIfAborted();
  onProgress?.({
    current: records.length,
    total: records.length,
    recordId: '',
    phase: 'packaging',
  });

  if (mode === 'merged') {
    const mergedBytes = await mergePdfDocuments(entries.map((e) => e.bytes));
    const mergedFileName = renderFileNameTemplate({
      template: zipFileNameTemplate.replace(/\.zip$/i, '.pdf'),
      templateName: asset.name,
      now,
      defaultExtension: '.pdf',
    });
    return {
      fileName: mergedFileName,
      bytes: mergedBytes,
      mimeType: 'application/pdf',
      count: records.length,
    };
  }

  const zipBytes = buildPdfZip(entries);
  const zipFileName = renderFileNameTemplate({
    template: zipFileNameTemplate,
    templateName: asset.name,
    now,
    defaultExtension: '.zip',
  });
  return {
    fileName: zipFileName,
    bytes: zipBytes,
    mimeType: 'application/zip',
    count: records.length,
  };
};

/**
 * ブラウザでバイナリをダウンロードさせるヘルパー。
 */
export const triggerBrowserDownload = (
  bytes: Uint8Array,
  fileName: string,
  mimeType: string
): void => {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
};
