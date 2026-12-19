export type SanitizeFilenameOptions = {
  /** 禁止文字を置換する文字列（既定: `'_'`） */
  replacement?: string;
  /** サニタイズ後に空文字となった場合の既定名（既定: `''`） */
  fallback?: string;
  /** 制御文字 (U+0000..U+001F) も置換するか（既定: `false`） */
  stripControlChars?: boolean;
};

/**
 * Windows / macOS / Linux で安全に扱えるファイル名へサニタイズします。
 */
export function sanitizeFilename(name: string, options?: SanitizeFilenameOptions): string {
  const { replacement = '_', fallback = '', stripControlChars = false } = options ?? {};
  let sanitized = name;
  if (stripControlChars) {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: ファイル名に含まれる制御文字を安全に除去するため
    sanitized = sanitized.replace(/[\u0000-\u001f]+/g, replacement);
  }
  sanitized = sanitized.replace(/[\\/:*?"<>|]/g, replacement).trim();
  return sanitized || fallback;
}
