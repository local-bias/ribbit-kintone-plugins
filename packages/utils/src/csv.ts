const PURE_NUMBER_REGEX = /^[+-]?\d+(\.\d+)?$/;

export type EscapeCsvCellOptions = {
  /**
   * 数式インジェクション対策（`=`, `+`, `-`, `@`, `\t`, `\r`, `\n` で始まる非数値セルの先頭に `'` を付与）
   * 既定: `true`
   */
  neutralizeFormula?: boolean;
};

export type BuildCsvOptions = EscapeCsvCellOptions & {
  /** 行区切り（既定: `'\r\n'`） */
  lineBreak?: string;
  /** UTF-8 BOM（`\uFEFF`）を先頭に付与するか（既定: `false`） */
  bom?: boolean;
};

/**
 * CSV セル値を安全にエスケープします（RFC 4180 + 数式インジェクション対策）。
 * 符号付き純数値（例: `-123`, `+45.6`）は数式とみなさずそのまま出力します。
 */
export function escapeCsvCell(
  raw: string | number | null | undefined,
  options?: EscapeCsvCellOptions
): string {
  if (raw === null || raw === undefined) {
    return '';
  }
  const { neutralizeFormula = true } = options ?? {};
  const str = String(raw);
  const needsFormulaGuard =
    neutralizeFormula &&
    str.length > 0 &&
    !PURE_NUMBER_REGEX.test(str) &&
    (str.startsWith('=') ||
      str.startsWith('+') ||
      str.startsWith('-') ||
      str.startsWith('@') ||
      str.startsWith('\t') ||
      str.startsWith('\r') ||
      str.startsWith('\n'));

  const safe = needsFormulaGuard ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * 2 次元配列を CSV 文字列へ変換します。
 */
export function buildCsv(
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
  options?: BuildCsvOptions
): string {
  const { lineBreak = '\r\n', bom = false, neutralizeFormula = true } = options ?? {};
  const escapeOptions: EscapeCsvCellOptions = { neutralizeFormula };
  const content = rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, escapeOptions)).join(','))
    .join(lineBreak);
  return bom ? `\uFEFF${content}` : content;
}
