import { downloadFile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { Font } from '@pdfme/common';
import { generate } from '@pdfme/generator';
import { PDFDocument } from '@pdfme/pdf-lib';
import { zipSync } from 'fflate';
import { type ExternalTableRowsMap, resolveReferenceTablesForRecords } from '@/lib/reference-table';
import type { LoadedTemplateAsset } from '@/lib/template-repository';
import type { FontConfig } from '@/schema/plugin-config';
import { resolvePdfmeFonts } from './font-loader';
import { applyPartSuffixToFileName, makeUniqueFileName, renderFileNameTemplate } from './formatter';
import { buildRecordPagePlans, type ImageDataUrlResolver } from './paginator';
import { pdfmePlugins } from './plugins';

export type BulkOutputMode = 'zip' | 'merged';

export type BulkProgress = {
  current: number;
  total: number;
  recordId: string;
  phase: 'generating' | 'packaging';
};

export type BulkRecordPart<T = kintoneAPI.RecordData> = {
  /** 1始まりのパート番号 */
  partIndex: number;
  /** 総パート数 */
  totalParts: number;
  /** 全体における開始件目（1始まり） */
  startNumber: number;
  /** 全体における終了件目（1始まり） */
  endNumber: number;
  /** このパートに含まれるレコード群 */
  records: T[];
};

/**
 * レコード一覧を 1 ファイルあたりの最大件数（chunkSize）ごとに分割する。
 */
export const splitRecordsIntoParts = <T>(
  records: readonly T[],
  chunkSize: number
): BulkRecordPart<T>[] => {
  if (records.length === 0) {
    return [];
  }
  const safeSize = Number.isFinite(chunkSize) ? Math.max(1, Math.floor(chunkSize)) : 1;
  const totalParts = Math.ceil(records.length / safeSize);
  const parts: BulkRecordPart<T>[] = [];

  for (let i = 0; i < totalParts; i += 1) {
    const startIdx = i * safeSize;
    const endIdx = Math.min(records.length, startIdx + safeSize);
    parts.push({
      partIndex: i + 1,
      totalParts,
      startNumber: startIdx + 1,
      endNumber: endIdx,
      records: records.slice(startIdx, endIdx),
    });
  }

  return parts;
};

/**
 * 指定パートの出力ファイル名を生成する（単一パート時は連番なし、複数パート時は `_part1` 等を付与）。
 */
export const buildBulkOutputFileName = (params: {
  mode: BulkOutputMode;
  zipFileNameTemplate: string;
  templateName: string;
  now: Date;
  partIndex?: number;
  totalParts?: number;
}): string => {
  const { mode, zipFileNameTemplate, templateName, now, partIndex = 1, totalParts = 1 } = params;
  const trimmedTemplate = zipFileNameTemplate.trim();
  const effectiveTemplate =
    mode === 'merged'
      ? trimmedTemplate.replace(/\.zip$/i, '.pdf')
      : trimmedTemplate.replace(/\.pdf$/i, '.zip');
  const defaultExtension = mode === 'merged' ? '.pdf' : '.zip';

  const rendered = renderFileNameTemplate({
    template: effectiveTemplate,
    templateName,
    now,
    defaultExtension,
    part: partIndex,
    totalParts,
  });

  // {{$part}} を含む場合、180文字切り捨て後にパート番号の差異が実際に残っているか検証する
  const hasEffectivePartToken =
    totalParts > 1 && /\{\{\s*\$part\s*\}\}/.test(effectiveTemplate)
      ? rendered !==
        renderFileNameTemplate({
          template: effectiveTemplate,
          templateName,
          now,
          defaultExtension,
          part: partIndex + 1,
          totalParts,
        })
      : false;

  return applyPartSuffixToFileName({
    fileName: rendered,
    template: effectiveTemplate,
    partIndex,
    totalParts,
    hasEffectivePartToken,
  });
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
export const mergePdfDocuments = async (
  pdfList: readonly Uint8Array[],
  signal?: AbortSignal
): Promise<Uint8Array> => {
  signal?.throwIfAborted();
  if (pdfList.length === 0) {
    throw new Error('結合対象のPDFがありません');
  }
  if (pdfList.length === 1 && pdfList[0]) {
    return pdfList[0];
  }

  const merged = await PDFDocument.create();
  for (const bytes of pdfList) {
    signal?.throwIfAborted();
    const src = await PDFDocument.load(bytes);
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    for (const page of copied) {
      merged.addPage(page);
    }
  }
  signal?.throwIfAborted();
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
  /** 複数パート出力時にフォント解決を使い回すための事前解決済みフォント */
  resolvedFont?: { font: Font; primaryFontName: string };
  /** 複数パート間で {{$today}} 等のタイムスタンプを統一するための基準日時 */
  now?: Date;
  /** 分割出力時のパート情報（totalParts > 1 のときファイル名へ `_partN` を付与） */
  partInfo?: { partIndex: number; totalParts: number };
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
    resolvedFont,
    partInfo,
  } = params;

  if (records.length === 0) {
    throw new Error('出力対象のレコードがありません');
  }

  signal?.throwIfAborted();

  const { font, primaryFontName } =
    resolvedFont ??
    (await resolvePdfmeFonts({
      fontConfig,
      customFontBytes: asset.customFontBytes,
      customFontName: asset.customFontName,
    }));

  // テンプレート内で参照されている関連レコード一覧があれば、このパートのレコード分をバッチ解決
  const externalTableRowsList = await resolveReferenceTablesForRecords({
    appId,
    document: asset.document,
    records,
    guestSpaceId,
    signal,
  });

  const resolveImage = createKintoneImageResolver(guestSpaceId);
  const now = params.now ?? new Date();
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

  const outputFileName = buildBulkOutputFileName({
    mode,
    zipFileNameTemplate,
    templateName: asset.name,
    now,
    partIndex: partInfo?.partIndex,
    totalParts: partInfo?.totalParts,
  });

  if (mode === 'merged') {
    const mergedBytes = await mergePdfDocuments(
      entries.map((e) => e.bytes),
      signal
    );
    signal?.throwIfAborted();
    return {
      fileName: outputFileName,
      bytes: mergedBytes,
      mimeType: 'application/pdf',
      count: records.length,
    };
  }

  const zipBytes = buildPdfZip(entries);
  return {
    fileName: outputFileName,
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
