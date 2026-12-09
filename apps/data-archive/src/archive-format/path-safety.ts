const UNSAFE_FILENAME_CHARS_RE = /[\\/:*?"<>|]/g;
const WINDOWS_RESERVED_BASENAME_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;
/** POSIX / macOS (APFS) / Linux (ext4) の単一パスセグメント上限（UTF-8 バイト長） */
export const MAX_ARCHIVE_PATH_SEGMENT_BYTES = 255;
/** プレフィックス（例: `att000001_`）を含めても 255 バイトを十分に下回るサニタイズ上限 */
const MAX_SANITIZED_FILENAME_BYTES = 180;
const MAX_SANITIZED_EXT_BYTES = 32;

const utf8Encoder = new TextEncoder();

const utf8ByteLength = (input: string): number => utf8Encoder.encode(input).byteLength;

const truncateUtf8ByBytes = (input: string, maxBytes: number): string => {
  if (maxBytes <= 0) return '';
  if (utf8ByteLength(input) <= maxBytes) return input;
  let out = '';
  let used = 0;
  for (const ch of input) {
    const len = utf8ByteLength(ch);
    if (used + len > maxBytes) break;
    out += ch;
    used += len;
  }
  return out;
};

const hasControlChar = (input: string): boolean => {
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
};

const stripControlChars = (input: string): string => {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += input[i];
    }
  }
  return out;
};

const OS_METADATA_BASENAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini']);

export const isOsMetadataPath = (archivePath: string): boolean => {
  const normalized = archivePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized) return false;
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '__MACOSX')) return true;
  const base = segments[segments.length - 1] ?? '';
  if (base.startsWith('._')) return true;
  return OS_METADATA_BASENAMES.has(base.toLowerCase());
};

export class UnsafeArchivePathError extends Error {
  readonly archivePath: string;

  constructor(archivePath: string, reason: string) {
    super(`Unsafe archive path (${reason}): ${archivePath}`);
    this.name = 'UnsafeArchivePathError';
    this.archivePath = archivePath;
  }
}

export const assertSafeArchivePath = (archivePath: string): string => {
  if (!archivePath || archivePath.length === 0) {
    throw new UnsafeArchivePathError(archivePath, 'empty path');
  }
  if (hasControlChar(archivePath) || archivePath.includes('\\')) {
    throw new UnsafeArchivePathError(archivePath, 'control char or backslash');
  }
  if (archivePath.startsWith('/') || /^[A-Za-z]:/.test(archivePath)) {
    throw new UnsafeArchivePathError(archivePath, 'must be relative');
  }
  const segments = archivePath.split('/');
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw new UnsafeArchivePathError(archivePath, 'invalid segment');
    }
    if (utf8ByteLength(segment) > MAX_ARCHIVE_PATH_SEGMENT_BYTES) {
      throw new UnsafeArchivePathError(
        archivePath,
        `segment exceeds ${MAX_ARCHIVE_PATH_SEGMENT_BYTES} UTF-8 bytes`
      );
    }
  }
  return archivePath;
};

export const assertSafeArchiveSegment = (segment: string): string => {
  if (segment.includes('/')) {
    throw new UnsafeArchivePathError(segment, 'segment must not contain "/"');
  }
  return assertSafeArchivePath(segment);
};

export const assertNoCaseInsensitivePathCollision = (paths: Iterable<string>): void => {
  const seen = new Map<string, string>();
  for (const rawPath of paths) {
    const safePath = assertSafeArchivePath(rawPath);
    const key = safePath.normalize('NFC').toLowerCase();
    const existing = seen.get(key);
    if (existing !== undefined) {
      throw new UnsafeArchivePathError(
        safePath,
        `case-insensitive or normalization path collision with "${existing}"`
      );
    }
    seen.set(key, safePath);
  }
};

const isWindowsReservedName = (name: string): boolean => {
  const firstDot = name.indexOf('.');
  const head = (firstDot >= 0 ? name.slice(0, firstDot) : name).replace(/[. ]+$/, '').trim();
  return WINDOWS_RESERVED_BASENAME_RE.test(head);
};

const guardWindowsReservedStem = (stem: string, maxBytes: number): string => {
  const trimmed = stem.replace(/[. ]+$/, '').trim();
  const safe = isWindowsReservedName(trimmed) ? `_${trimmed}` : trimmed;
  let truncated = truncateUtf8ByBytes(safe, maxBytes)
    .replace(/[. ]+$/, '')
    .trim();
  if (isWindowsReservedName(truncated)) {
    truncated = truncateUtf8ByBytes(`_${truncated}`, maxBytes)
      .replace(/[. ]+$/, '')
      .trim();
  }
  return truncated;
};

export const sanitizeAttachmentFileName = (
  originalName: string,
  maxBytes: number = MAX_SANITIZED_FILENAME_BYTES
): string => {
  const cleaned = stripControlChars(originalName.normalize('NFC'))
    .replace(UNSAFE_FILENAME_CHARS_RE, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'file';
  }

  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot > 0 && lastDot < cleaned.length - 1) {
    const rawExt = cleaned.slice(lastDot).replace(/[. ]+$/, '');
    const ext = truncateUtf8ByBytes(
      rawExt,
      Math.min(MAX_SANITIZED_EXT_BYTES, Math.max(0, maxBytes - 4))
    );
    const extBytes = utf8ByteLength(ext);
    const stemBudget = Math.max(1, maxBytes - extBytes);
    const rawStem = cleaned
      .slice(0, lastDot)
      .replace(/[. ]+$/, '')
      .trim();
    const stem = guardWindowsReservedStem(rawStem || 'file', stemBudget);
    const joined = `${stem || 'file'}${ext}`.replace(/[. ]+$/, '');
    return joined || 'file';
  }

  return guardWindowsReservedStem(cleaned, maxBytes) || 'file';
};

export const buildAttachmentArchivePath = (
  attachmentsDir: string,
  attachmentId: string,
  originalName: string
): string => {
  const safeName = sanitizeAttachmentFileName(originalName);
  return assertSafeArchivePath(`${attachmentsDir}/${attachmentId}_${safeName}`);
};

export const buildArtifactArchivePath = (artifactsDir: string, fileName: string): string => {
  const safeName = sanitizeAttachmentFileName(fileName);
  return assertSafeArchivePath(`${artifactsDir}/${safeName}`);
};
