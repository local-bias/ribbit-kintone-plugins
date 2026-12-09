/**
 * 日付・時刻・日時値の正規化規則（herita 仕様 §4「日時値の規則」の正本実装）。
 */

const DATETIME_RE =
  /^(\d{4}-\d{2}-\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?([Zz]|([+-])(\d{2}):?(\d{2}))$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?$/;

const MAX_HOUR = 23;
const MAX_MINUTE_OR_SECOND = 59;

const isValidClock = (hour: number, minute: number, second: number): boolean =>
  hour <= MAX_HOUR && minute <= MAX_MINUTE_OR_SECOND && second <= MAX_MINUTE_OR_SECOND;

export const normalizeDateTimeForIndex = (value: string): string | null => {
  const match = DATETIME_RE.exec(value.trim());
  if (!match) return null;
  const [, datePart, hh, mm, ss, fraction, offsetRaw, sign, offHh, offMm] = match;
  if (!datePart || normalizeDateForIndex(datePart) === null) return null;
  if (!isValidClock(Number(hh), Number(mm), ss !== undefined ? Number(ss) : 0)) return null;
  let offset = 'Z';
  if (sign !== undefined) {
    if (!isValidClock(Number(offHh), Number(offMm), 0)) return null;
    offset = `${sign}${offHh}:${offMm}`;
  } else if (offsetRaw !== 'Z' && offsetRaw !== 'z') {
    return null;
  }
  const parsed = new Date(`${datePart}T${hh}:${mm}:${ss ?? '00'}${fraction ?? ''}${offset}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

export const normalizeDateForIndex = (value: string): string | null => {
  const trimmed = value.trim();
  const match = DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
};

export const normalizeTimeForIndex = (value: string): string | null => {
  const match = TIME_RE.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  if (!isValidClock(hour, minute, second)) return null;
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}${match[4] ?? ''}`;
};

export const normalizeTemporalValueForIndex = (
  type: string,
  value: string
): string | null | undefined => {
  switch (type) {
    case 'datetime':
    case 'created_at':
    case 'updated_at':
      return normalizeDateTimeForIndex(value);
    case 'date':
      return normalizeDateForIndex(value);
    case 'time':
      return normalizeTimeForIndex(value);
    default:
      return undefined;
  }
};
