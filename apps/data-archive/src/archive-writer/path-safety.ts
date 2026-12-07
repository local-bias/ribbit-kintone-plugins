const UNSAFE_FILENAME_CHARS_RE = /[\\/:*?"<>|]/g;
const MAX_FILENAME_BASE_LENGTH = 100;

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

/**
 * アーカイブ内の相対パスを検証し、ZIP Slip・制御文字・バックスラッシュ等の不正パスを拒否する。
 */
export const assertSafeArchivePath = (archivePath: string): string => {
  if (!archivePath || archivePath.length === 0) {
    throw new Error('Archive path must not be empty');
  }
  if (hasControlChar(archivePath) || archivePath.includes('\\')) {
    throw new Error(`Unsafe archive path (control char or backslash): ${archivePath}`);
  }
  if (archivePath.startsWith('/') || /^[A-Za-z]:/.test(archivePath)) {
    throw new Error(`Archive path must be relative: ${archivePath}`);
  }
  const segments = archivePath.split('/');
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw new Error(`Unsafe archive path segment: ${archivePath}`);
    }
  }
  return archivePath;
};

/**
 * 添付ファイルの元ファイル名をアーカイブ内の安全なファイル名へサニタイズする。
 * Windows 環境での末尾ドット・空白欠落を防ぐため末尾の `.` と空白も除去する。
 */
export const sanitizeAttachmentFileName = (originalName: string): string => {
  const cleaned = stripControlChars(originalName)
    .replace(UNSAFE_FILENAME_CHARS_RE, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'file';
  }

  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot > 0 && lastDot < cleaned.length - 1) {
    const ext = cleaned.slice(lastDot, lastDot + 20).replace(/[. ]+$/, '');
    const stem = cleaned.slice(0, lastDot).slice(0, MAX_FILENAME_BASE_LENGTH).trim();
    const joined = `${stem || 'file'}${ext}`;
    return joined.replace(/[. ]+$/, '') || 'file';
  }

  return cleaned.slice(0, MAX_FILENAME_BASE_LENGTH).replace(/[. ]+$/, '') || 'file';
};

/**
 * 添付ファイルのアーカイブ内相対パスを生成する（例: `apps/a001/attachments/att000001_invoice.pdf`）。
 */
export const buildAttachmentArchivePath = (
  attachmentsDir: string,
  attachmentId: string,
  originalName: string
): string => {
  const safeName = sanitizeAttachmentFileName(originalName);
  return assertSafeArchivePath(`${attachmentsDir}/${attachmentId}_${safeName}`);
};
