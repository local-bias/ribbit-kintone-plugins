export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export const SUPPORTED_PDF_MIME_TYPE = 'application/pdf' as const;

export const SUPPORTED_OCR_MIME_TYPES = [
  ...SUPPORTED_IMAGE_MIME_TYPES,
  SUPPORTED_PDF_MIME_TYPE,
] as const;

export type SupportedOcrMimeType = (typeof SUPPORTED_OCR_MIME_TYPES)[number];

export const OCR_FILE_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.gif,.pdf,image/png,image/jpeg,image/webp,image/gif,application/pdf';

/** 読み込み時点で許可する元ファイルの最大サイズ (20 MB) */
export const MAX_SOURCE_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_SOURCE_FILE_MB = 20;

/**
 * リサイズ・圧縮後に AI へ送信するバイナリの上限 (7.5 MB)。
 * base64 エンコード時は約 1.33 倍 (~10 MB) になるため、kintone Proxy のリクエスト上限超過を事前に検知する。
 */
export const MAX_PAYLOAD_BYTES = Math.floor(7.5 * 1024 * 1024);

const EXTENSION_MIME_MAP: Record<string, SupportedOcrMimeType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
};

const SUPPORTED_SET = new Set<string>(SUPPORTED_OCR_MIME_TYPES);

/**
 * MIMEタイプまたはファイル名拡張子から対応するOCR用メディアタイプを解決する。
 */
export const resolveOcrMediaType = (
  contentType: string | undefined,
  fileName: string
): SupportedOcrMimeType | null => {
  const normalized = (contentType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalized === 'image/jpg') return 'image/jpeg';
  if (SUPPORTED_SET.has(normalized)) return normalized as SupportedOcrMimeType;

  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = fileName.slice(dotIdx + 1).toLowerCase();
    return EXTENSION_MIME_MAP[ext] ?? null;
  }
  return null;
};

export const isPdfMediaType = (mediaType: SupportedOcrMimeType): boolean =>
  mediaType === SUPPORTED_PDF_MIME_TYPE;

export type PreparedOcrFile = {
  fileName: string;
  mediaType: SupportedOcrMimeType;
  data: Uint8Array;
  resized: boolean;
};

export class FileValidationError extends Error {
  constructor(
    readonly code: 'unsupported-type' | 'too-large' | 'payload-too-large',
    message: string
  ) {
    super(message);
  }
}

const blobToUint8Array = async (blob: Blob): Promise<Uint8Array> =>
  new Uint8Array(await blob.arrayBuffer());

const loadImageFromBlob = (blob: Blob): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (event) => {
      URL.revokeObjectURL(url);
      reject(event);
    };
    img.src = url;
  });

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });

/**
 * 大きな画像を長辺 `maxEdgePx` 以下に縮小して通信サイズを抑える。
 * GIF (アニメーション保持) や PDF、あるいはCanvas非対応環境では元データをそのまま返す。
 */
const resizeImageIfNeeded = async (
  blob: Blob,
  mediaType: SupportedOcrMimeType,
  maxEdgePx: number
): Promise<{ data: Uint8Array; mediaType: SupportedOcrMimeType; resized: boolean }> => {
  if (
    mediaType === 'application/pdf' ||
    mediaType === 'image/gif' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return { data: await blobToUint8Array(blob), mediaType, resized: false };
  }

  try {
    const img = await loadImageFromBlob(blob);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const maxDim = Math.max(width, height);
    if (!maxDim || maxDim <= maxEdgePx) {
      return { data: await blobToUint8Array(blob), mediaType, resized: false };
    }

    const scale = maxEdgePx / maxDim;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { data: await blobToUint8Array(blob), mediaType, resized: false };
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputType: SupportedOcrMimeType = mediaType === 'image/png' ? 'image/png' : 'image/jpeg';
    const resizedBlob = await canvasToBlob(
      canvas,
      outputType,
      outputType === 'image/jpeg' ? 0.9 : undefined
    );
    if (!resizedBlob) {
      return { data: await blobToUint8Array(blob), mediaType, resized: false };
    }
    return {
      data: await blobToUint8Array(resizedBlob),
      mediaType: outputType,
      resized: true,
    };
  } catch {
    return { data: await blobToUint8Array(blob), mediaType, resized: false };
  }
};

export const prepareFileForOcr = async (params: {
  blob: Blob;
  fileName: string;
  contentType?: string;
  maxImageEdgePx: number;
}): Promise<PreparedOcrFile> => {
  const { blob, fileName, contentType, maxImageEdgePx } = params;
  const mediaType = resolveOcrMediaType(contentType ?? blob.type, fileName);
  if (!mediaType) {
    throw new FileValidationError('unsupported-type', `Unsupported file type: ${fileName}`);
  }
  if (blob.size > MAX_SOURCE_FILE_BYTES) {
    throw new FileValidationError('too-large', `File exceeds ${MAX_SOURCE_FILE_MB} MB`);
  }

  const processed = await resizeImageIfNeeded(blob, mediaType, maxImageEdgePx);
  if (processed.data.byteLength > MAX_PAYLOAD_BYTES) {
    throw new FileValidationError(
      'payload-too-large',
      `Prepared payload exceeds ${MAX_PAYLOAD_BYTES} bytes`
    );
  }
  return {
    fileName,
    mediaType: processed.mediaType,
    data: processed.data,
    resized: processed.resized,
  };
};
