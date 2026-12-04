import { useObjectUrl } from '../../use-object-url';
import { ErrorPlaceholder, LoadingPlaceholder } from '../placeholder';
import { useAsync } from '../use-async';

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"
const PDF_HEADER_SCAN_BYTES = 1024;
const PDF_MIN_VERSION_LENGTH = 3; // "<digit>.<digit>"

function isAsciiDigit(byte: number): boolean {
  return byte >= 0x30 && byte <= 0x39;
}

function isAsciiWhitespace(byte: number): boolean {
  return byte === 0x09 || byte === 0x0a || byte === 0x0d || byte === 0x20;
}

/**
 * バイト列の先頭（UTF-8 BOM および ASCII 空白を除く）が正当な PDF ヘッダ
 * (`%PDF-<major>.<minor>`) で始まっているかを検証します。
 * HTML/PDF ポリグロットや JSON 内への文字列埋め込みを拒否します。
 */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, PDF_HEADER_SCAN_BYTES);
  let offset = 0;

  // 先頭の UTF-8 BOM (EF BB BF) をスキップ
  if (limit >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    offset = 3;
  }

  // 先頭の ASCII 空白・改行をスキップ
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
 * 拡張子偽装された HTML 等が同一オリジン `blob:` URL 上で実行されるのを防ぎます。
 */
export async function toSafePdfBlob(blob: Blob): Promise<Blob | null> {
  const headerBuffer = await blob.slice(0, PDF_HEADER_SCAN_BYTES).arrayBuffer();
  if (!hasPdfSignature(new Uint8Array(headerBuffer))) {
    return null;
  }
  return new Blob([blob], { type: 'application/pdf' });
}

export default function PdfPreview({ blob, fileName }: { blob: Blob; fileName: string }) {
  const state = useAsync(() => toSafePdfBlob(blob), [blob]);
  const safeBlob = state.status === 'success' ? state.data : null;
  const url = useObjectUrl(safeBlob);

  if (state.status === 'loading') {
    return <LoadingPlaceholder label='PDFを読み込んでいます' />;
  }
  if (state.status === 'error' || !safeBlob) {
    return <ErrorPlaceholder message='有効なPDFファイルとして読み込めませんでした。' />;
  }
  if (!url) {
    return <LoadingPlaceholder label='PDFを読み込んでいます' />;
  }
  return <iframe src={url} title={fileName} className='rad:border-0 rad:w-full rad:h-[85svh]' />;
}
