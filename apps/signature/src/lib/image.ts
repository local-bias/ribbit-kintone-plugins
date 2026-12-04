import { IMAGE_FORMAT_LIST, type ImageFormat } from '@/schema/image';

export const FORMAT_MIME_MAP: Record<ImageFormat, string> = {
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  jpeg: 'image/jpeg',
};

export const FORMAT_EXTENSION_MAP: Record<ImageFormat, string> = {
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  jpeg: 'jpg',
};

export const FORMAT_LABEL_MAP: Record<ImageFormat, string> = {
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
  jpeg: 'JPEG',
};

export type FormatSupportStatus = {
  format: ImageFormat;
  label: string;
  supported: boolean;
};

export type EncodedImageResult = {
  blob: Blob;
  requestedFormat: ImageFormat;
  actualFormat: ImageFormat;
  mimeType: string;
  extension: string;
  fellBack: boolean;
};

/**
 * MIME タイプ文字列から対応する ImageFormat を逆引きする。
 */
export const mimeTypeToImageFormat = (mimeType: string): ImageFormat | null => {
  const normalized = mimeType.trim().toLowerCase().split(';')[0];
  switch (normalized) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpeg';
    default:
      return null;
  }
};

/**
 * 指定した画像フォーマットの Canvas エンコードが現在のブラウザでサポートされているか判定する。
 * `apps/image-converter` と同様に 1x1 Canvas の `toDataURL` 出力プレフィックスで検証する。
 */
export const isFormatSupported = (format: ImageFormat): boolean => {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const mimeType = FORMAT_MIME_MAP[format];
    const dataUrl = canvas.toDataURL(mimeType);
    return dataUrl.startsWith(`data:${mimeType}`);
  } catch {
    return false;
  }
};

/**
 * 全対応フォーマットのブラウザサポート状況一覧を取得する。
 */
export const getFormatSupportList = (
  supportChecker: (format: ImageFormat) => boolean = isFormatSupported
): FormatSupportStatus[] => {
  return IMAGE_FORMAT_LIST.map((format) => ({
    format,
    label: FORMAT_LABEL_MAP[format],
    supported: supportChecker(format),
  }));
};

/**
 * 要求されたフォーマットとブラウザサポート状況から実際の出力フォーマットを決定する。
 * AVIF 非対応時は WebP → PNG の順に安全にフォールバックする。
 */
export const resolveExportFormat = (
  requestedFormat: ImageFormat,
  supportChecker: (format: ImageFormat) => boolean = isFormatSupported
): { actualFormat: ImageFormat; fellBack: boolean } => {
  if (supportChecker(requestedFormat)) {
    return { actualFormat: requestedFormat, fellBack: false };
  }

  if (requestedFormat === 'avif' && supportChecker('webp')) {
    return { actualFormat: 'webp', fellBack: true };
  }

  return { actualFormat: 'png', fellBack: requestedFormat !== 'png' };
};

/**
 * Canvas 要素から指定 MIME タイプの Blob を生成する。
 */
export const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Failed to encode canvas to ${mimeType}`));
        }
      },
      mimeType,
      quality
    );
  });
};

/**
 * Canvas を要求フォーマット（WebP / AVIF / PNG / JPEG）の Blob に変換する。
 * 非対応ブラウザでは互換形式へ自動フォールバックし、生成された Blob の実 MIME と拡張子を一致させる。
 */
export const canvasToBlobWithFallback = async (
  canvas: HTMLCanvasElement,
  requestedFormat: ImageFormat,
  quality: number = 0.9,
  supportChecker: (format: ImageFormat) => boolean = isFormatSupported
): Promise<EncodedImageResult> => {
  const clampedQuality = Math.min(1, Math.max(0.1, quality));
  const resolved = resolveExportFormat(requestedFormat, supportChecker);
  const targetMime = FORMAT_MIME_MAP[resolved.actualFormat];
  const encodeQuality = resolved.actualFormat === 'png' ? undefined : clampedQuality;

  let blob: Blob;
  let attemptedFormat: ImageFormat = resolved.actualFormat;
  try {
    blob = await canvasToBlob(canvas, targetMime, encodeQuality);
  } catch {
    // 要求形式での toBlob が失敗した場合は PNG で最終フォールバックを試みる
    attemptedFormat = 'png';
    blob = await canvasToBlob(canvas, FORMAT_MIME_MAP.png);
  }

  // ブラウザが静かに image/png へフォールバックした場合でも実 MIME と拡張子を一致させる
  const detectedFormat = mimeTypeToImageFormat(blob.type) ?? attemptedFormat;
  const actualMime = FORMAT_MIME_MAP[detectedFormat];
  const normalizedBlob = blob.type === actualMime ? blob : new Blob([blob], { type: actualMime });

  return {
    blob: normalizedBlob,
    requestedFormat,
    actualFormat: detectedFormat,
    mimeType: actualMime,
    extension: FORMAT_EXTENSION_MAP[detectedFormat],
    fellBack: detectedFormat !== requestedFormat,
  };
};

/**
 * ダウンロードした Blob が表示可能な画像データかどうか検証する。
 * kintone API がエラー JSON や HTML ページを返却した場合を除外する。
 */
export const isValidImageBlob = (blob: Blob): boolean => {
  if (!blob || blob.size <= 0) {
    return false;
  }
  const type = blob.type.trim().toLowerCase().split(';')[0] ?? '';
  if (!type || type === 'application/octet-stream') {
    return true;
  }
  return type.startsWith('image/');
};
