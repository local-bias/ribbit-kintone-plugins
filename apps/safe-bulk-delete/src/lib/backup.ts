/**
 * 削除前バックアップ（CSV）の組み立て。
 *
 * kintone 標準の「ファイルから読み込む」で戻しやすいように、
 * - 1 行目はフィールド名（同名がある場合はフィールドコードを併記）
 * - 複数の値（チェックボックス、ユーザー選択など）はセル内で改行区切り
 * - 文字コードは UTF-8（BOM 付き、Excel でも文字化けしない）
 * とする。サブテーブルはこの CSV には含めない。添付ファイルはファイル名だけを残す。
 */

export type BackupFieldMeta = {
  code: string;
  label: string;
  type: string;
};

export type BackupRecord = Record<string, { type?: string; value?: unknown } | undefined>;

/** バックアップに含めないフィールドの種類 */
const EXCLUDED_TYPES = new Set([
  'SUBTABLE',
  '__REVISION__',
  'REFERENCE_TABLE',
  'GROUP',
  'LABEL',
  'SPACER',
  'HR',
]);

const ID_COLUMN: BackupFieldMeta = { code: '$id', label: 'レコードID', type: '__ID__' };

const BOM = '\uFEFF';

/**
 * 1 つのフィールドの値を CSV のセル文字列にする。
 */
export const stringifyFieldValue = (field: BackupRecord[string]): string => {
  const value = field?.value;
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (item && typeof item === 'object') {
          const entry = item as { code?: unknown; name?: unknown };
          if (field?.type === 'FILE') {
            return String(entry.name ?? '');
          }
          return String(entry.code ?? entry.name ?? '');
        }
        return '';
      })
      .filter((text) => text !== '')
      .join('\n');
  }
  if (typeof value === 'object') {
    const entry = value as { code?: unknown; name?: unknown };
    return String(entry.code ?? entry.name ?? '');
  }
  return '';
};

const escapeCsvCell = (text: string): string => {
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

/**
 * CSV に出す列を決める。レコード ID を先頭に、フォーム定義の順に並べる。
 * フォーム定義に無いがレコードに含まれるフィールド（レコード番号など）も末尾に足す。
 */
export const resolveBackupColumns = (
  fields: BackupFieldMeta[],
  records: BackupRecord[]
): BackupFieldMeta[] => {
  const columns: BackupFieldMeta[] = [ID_COLUMN];
  const seen = new Set<string>([ID_COLUMN.code]);

  for (const field of fields) {
    if (seen.has(field.code) || EXCLUDED_TYPES.has(field.type)) {
      continue;
    }
    columns.push(field);
    seen.add(field.code);
  }

  for (const record of records) {
    for (const [code, field] of Object.entries(record)) {
      const type = field?.type ?? '';
      if (seen.has(code) || EXCLUDED_TYPES.has(type)) {
        continue;
      }
      columns.push({ code, label: code, type });
      seen.add(code);
    }
  }

  return columns;
};

/**
 * 見出しを作る。フィールド名が重複する列はフィールドコードを括弧で添える。
 */
const buildHeaders = (columns: BackupFieldMeta[]): string[] => {
  const labelCounts = new Map<string, number>();
  for (const column of columns) {
    labelCounts.set(column.label, (labelCounts.get(column.label) ?? 0) + 1);
  }
  return columns.map((column) =>
    (labelCounts.get(column.label) ?? 0) > 1 ? `${column.label}(${column.code})` : column.label
  );
};

/**
 * レコードの配列からバックアップ CSV の文字列（BOM 付き）を作る。
 */
export const buildBackupCsv = (fields: BackupFieldMeta[], records: BackupRecord[]): string => {
  const columns = resolveBackupColumns(fields, records);
  const lines = [buildHeaders(columns).map(escapeCsvCell).join(',')];
  for (const record of records) {
    lines.push(
      columns.map((column) => escapeCsvCell(stringifyFieldValue(record[column.code]))).join(',')
    );
  }
  return `${BOM}${lines.join('\r\n')}\r\n`;
};

/**
 * バックアップに含められなかったものがあるかどうか（サブテーブル・添付ファイル）。
 */
export const getBackupOmissions = (
  fields: BackupFieldMeta[]
): { hasSubtable: boolean; hasFile: boolean } => ({
  hasSubtable: fields.some((field) => field.type === 'SUBTABLE'),
  hasFile: fields.some((field) => field.type === 'FILE'),
});

const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * バックアップのファイル名。例: 削除前バックアップ_app12_20261221-0930_35件.csv
 */
export const buildBackupFileName = (appId: string | number, count: number, now: Date): string => {
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours()
  )}${pad(now.getMinutes())}`;
  return `削除前バックアップ_app${appId}_${stamp}_${count}件.csv`;
};
