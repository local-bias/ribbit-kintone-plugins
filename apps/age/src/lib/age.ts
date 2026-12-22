const DATE_ONLY_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

/**
 * 日付文字列（YYYY-MM-DD または ISO 日時文字列）から満年齢を算出する。
 * 不正な日付文字列の場合は `null` を返す。
 */
export const calculateAge = (dateValue: string, now: Date = new Date()): number | null => {
  const trimmed = dateValue.trim();
  if (!trimmed) {
    return null;
  }

  let year: number;
  let month: number;
  let day: number;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnlyMatch) {
    year = Number(dateOnlyMatch[1]);
    month = Number(dateOnlyMatch[2]) - 1;
    day = Number(dateOnlyMatch[3]);
    const check = new Date(year, month, day);
    if (check.getFullYear() !== year || check.getMonth() !== month || check.getDate() !== day) {
      return null;
    }
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }
    year = parsed.getFullYear();
    month = parsed.getMonth();
    day = parsed.getDate();
  }

  const nowY = now.getFullYear();
  const nowM = now.getMonth();
  const nowD = now.getDate();

  const yearDiff = nowY - year;
  const hasHadBirthday = nowM > month || (nowM === month && nowD >= day);

  return hasHadBirthday ? yearDiff : yearDiff - 1;
};
