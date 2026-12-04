import {
  isSafeKintoneFileKey,
  type KintoneFileTargetParams,
  normalizeKintoneFileTargetParams,
} from '@repo/plugin';

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"
const PDF_HEADER_SCAN_BYTES = 1024;
const PDF_MIN_VERSION_LENGTH = 3; // "<digit>.<digit>"

/** PDF プレビューを開く際に指定するパラメータ */
export type PdfPreviewOpenParams = {
  /** 必須: kintone のファイルキー */
  fileKey: string;
  /** 任意: ファイル名（タイトル表示用） */
  fileName?: string;
  /** 任意: MIME タイプ */
  contentType?: string;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAsciiDigit(byte: number): boolean {
  return byte >= 0x30 && byte <= 0x39;
}

function isAsciiWhitespace(byte: number): boolean {
  return byte === 0x09 || byte === 0x0a || byte === 0x0d || byte === 0x20;
}

/**
 * 外部入力を `PdfPreviewOpenParams` に正規化・検証します。
 * 不正な入力の場合は `null` を返します。
 */
export function normalizePdfOpenParams(input: unknown): PdfPreviewOpenParams | null {
  if (!isPlainObject(input)) {
    return null;
  }

  const { fileKey, fileName, contentType } = input;
  if (!isSafeKintoneFileKey(fileKey)) {
    return null;
  }
  if (fileName !== undefined && typeof fileName !== 'string') {
    return null;
  }
  if (contentType !== undefined && typeof contentType !== 'string') {
    return null;
  }

  const normalizedFileName =
    typeof fileName === 'string' && fileName.trim().length > 0 ? fileName.trim() : undefined;
  const normalizedContentType =
    typeof contentType === 'string' && contentType.trim().length > 0
      ? contentType.trim()
      : undefined;

  return {
    fileKey,
    ...(normalizedFileName !== undefined ? { fileName: normalizedFileName } : {}),
    ...(normalizedContentType !== undefined ? { contentType: normalizedContentType } : {}),
  };
}

/**
 * ファイル名または MIME タイプから PDF プレビュー対象かどうかを判定します。
 */
export function isPdfFileTarget(params: KintoneFileTargetParams): boolean {
  const normalized = normalizeKintoneFileTargetParams(params);
  if (!normalized) {
    return false;
  }
  if (normalized.fileName.toLowerCase().endsWith('.pdf')) {
    return true;
  }
  const mime = normalized.contentType?.toLowerCase().split(';')[0]?.trim();
  return mime === 'application/pdf';
}

/**
 * バイト列の先頭（UTF-8 BOM および ASCII 空白を除く）が正当な PDF ヘッダ
 * (`%PDF-<major>.<minor>`) で始まっているかを検証します。
 */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, PDF_HEADER_SCAN_BYTES);
  let offset = 0;

  if (limit >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    offset = 3;
  }

  while (offset < limit && isAsciiWhitespace(bytes[offset] ?? -1)) {
    offset++;
  }

  if (offset + PDF_SIGNATURE.length + PDF_MIN_VERSION_LENGTH > limit) {
    return false;
  }

  for (let i = 0; i < PDF_SIGNATURE.length; i++) {
    if (bytes[offset + i] !== PDF_SIGNATURE[i]) {
      return false;
    }
  }

  const versionOffset = offset + PDF_SIGNATURE.length;
  const major = bytes[versionOffset] ?? -1;
  const dot = bytes[versionOffset + 1] ?? -1;
  const minor = bytes[versionOffset + 2] ?? -1;
  return isAsciiDigit(major) && dot === 0x2e && isAsciiDigit(minor);
}

/**
 * PDF ヘッダを検証した上で MIME タイプを `application/pdf` に固定した Blob を返します。
 * 外部 API 経由で HTML 等が渡された場合の同一オリジン XSS を防ぎます。
 */
export async function toSafePdfBlob(blob: Blob): Promise<Blob | null> {
  const headerBuffer = await blob.slice(0, PDF_HEADER_SCAN_BYTES).arrayBuffer();
  if (!hasPdfSignature(new Uint8Array(headerBuffer))) {
    return null;
  }
  return new Blob([blob], { type: 'application/pdf' });
}
