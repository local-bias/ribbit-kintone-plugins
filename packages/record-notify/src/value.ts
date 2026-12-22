export type NotifyFieldLike = { type?: string; value?: unknown } | undefined;
export type NotifyRecordLike = Record<string, NotifyFieldLike>;

/**
 * フィールドの値を通知本文・条件判定用の文字列にする。
 * 複数の値は区切り文字でつなぐ。ユーザー・組織・グループは名前、添付ファイルはファイル名。
 * サブテーブルは行数を返す。
 */
export const fieldValueToText = (field: NotifyFieldLike, separator = ', '): string => {
  const value = field?.value;
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (field?.type === 'SUBTABLE' && Array.isArray(value)) {
    return String(value.length);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (item && typeof item === 'object') {
          const entry = item as { name?: unknown; code?: unknown };
          return String(entry.name ?? entry.code ?? '');
        }
        return '';
      })
      .filter((text) => text !== '')
      .join(separator);
  }
  if (typeof value === 'object') {
    const entry = value as { name?: unknown; code?: unknown };
    return String(entry.name ?? entry.code ?? '');
  }
  return '';
};

/**
 * 条件判定に使う値の一覧。複数選択系は個々の値、それ以外は文字列 1 つ。
 */
export const fieldValueToList = (field: NotifyFieldLike): string[] => {
  const value = field?.value;
  if (Array.isArray(value) && field?.type !== 'SUBTABLE') {
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (item && typeof item === 'object') {
          const entry = item as { code?: unknown; name?: unknown };
          return String(entry.code ?? entry.name ?? '');
        }
        return '';
      })
      .filter((text) => text !== '');
  }
  const text = fieldValueToText(field);
  return text === '' ? [] : [text];
};
