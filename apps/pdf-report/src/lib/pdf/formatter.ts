import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type {
  DateFormatPattern,
  FieldBinding,
  FieldFormat,
  RoundingMode,
  SystemBindingKey,
} from '@/schema/report-template';

export type SystemContext = {
  page: number;
  totalPages: number;
  now: Date;
  recordId: string;
  appId: string;
  templateName: string;
};

type EraDefinition = {
  name: string;
  short: string;
  startYear: number;
  startMonth: number;
  startDay: number;
};

const JAPANESE_ERAS: readonly EraDefinition[] = [
  { name: '令和', short: 'R', startYear: 2019, startMonth: 5, startDay: 1 },
  { name: '平成', short: 'H', startYear: 1989, startMonth: 1, startDay: 8 },
  { name: '昭和', short: 'S', startYear: 1926, startMonth: 12, startDay: 25 },
  { name: '大正', short: 'T', startYear: 1912, startMonth: 7, startDay: 30 },
  { name: '明治', short: 'M', startYear: 1868, startMonth: 1, startDay: 25 },
];

const pad2 = (n: number): string => String(n).padStart(2, '0');

const findEra = (year: number, month: number, day: number): EraDefinition | null => {
  for (const era of JAPANESE_ERAS) {
    if (
      year > era.startYear ||
      (year === era.startYear &&
        (month > era.startMonth || (month === era.startMonth && day >= era.startDay)))
    ) {
      return era;
    }
  }
  return null;
};

/**
 * kintone の DATE ("2026-04-01") または DATETIME ("2026-04-01T09:30:00Z") を
 * ローカル日付成分へパースする。DATE単体はタイムゾーンずれを防ぐため文字列分解を優先する。
 */
export const parseKintoneDate = (
  raw: string
): { year: number; month: number; day: number; hour: number; minute: number } | null => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    return {
      year: Number(dateOnlyMatch[1]),
      month: Number(dateOnlyMatch[2]),
      day: Number(dateOnlyMatch[3]),
      hour: 0,
      minute: 0,
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
    hour: parsed.getHours(),
    minute: parsed.getMinutes(),
  };
};

export const formatDateComponents = (
  parts: { year: number; month: number; day: number; hour: number; minute: number },
  pattern: DateFormatPattern
): string => {
  const { year, month, day, hour, minute } = parts;
  switch (pattern) {
    case 'yyyy/MM/dd':
      return `${year}/${pad2(month)}/${pad2(day)}`;
    case 'yyyy-MM-dd':
      return `${year}-${pad2(month)}-${pad2(day)}`;
    case 'yyyy年M月d日':
      return `${year}年${month}月${day}日`;
    case 'yyyy/MM/dd HH:mm':
      return `${year}/${pad2(month)}/${pad2(day)} ${pad2(hour)}:${pad2(minute)}`;
    case 'yyyy年M月d日 HH:mm':
      return `${year}年${month}月${day}日 ${pad2(hour)}:${pad2(minute)}`;
    case 'wareki-short': {
      const era = findEra(year, month, day);
      if (!era) return `${year}.${month}.${day}`;
      const eraYear = year - era.startYear + 1;
      return `${era.short}${eraYear}.${month}.${day}`;
    }
    case 'wareki-long': {
      const era = findEra(year, month, day);
      if (!era) return `${year}年${month}月${day}日`;
      const eraYear = year - era.startYear + 1;
      const yearLabel = eraYear === 1 ? '元' : String(eraYear);
      return `${era.name}${yearLabel}年${month}月${day}日`;
    }
  }
};

const shiftDecimalExponent = (value: number, deltaExp: number): number => {
  const [mantissa, expStr = '0'] = String(value).split(/[eE]/);
  return Number(`${mantissa}e${Number(expStr) + deltaExp}`);
};

/**
 * 2進浮動小数点誤差（例: 1.005 * 100 === 100.49999999999999）を避けるため
 * 既存指数を加算した10進シフトを行い、負数は絶対値基準（0方向切り捨て・絶対値四捨五入/切り上げ）で丸める。
 */
const applyRounding = (value: number, decimalPlaces: number, mode: RoundingMode): number => {
  const sign = value < 0 ? -1 : 1;
  const absVal = Math.abs(value);
  const shifted = shiftDecimalExponent(absVal, decimalPlaces);
  if (!Number.isFinite(shifted)) {
    return value;
  }

  let roundedInt: number;
  switch (mode) {
    case 'floor':
      roundedInt = Math.floor(shifted);
      break;
    case 'ceil':
      roundedInt = Math.ceil(shifted);
      break;
    case 'round':
      roundedInt = Math.round(shifted);
      break;
  }

  const result = shiftDecimalExponent(roundedInt, -decimalPlaces);
  return result === 0 ? 0 : sign * result;
};

export const formatNumberString = (raw: string, format: FieldFormat): string => {
  const cleaned = raw.replaceAll(',', '').trim();
  if (cleaned === '') return '';
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return `${format.prefix}${raw}${format.suffix}`;
  }

  let fixed: string;
  if (format.decimalPlaces !== null) {
    const rounded = applyRounding(num, format.decimalPlaces, format.roundingMode);
    fixed = rounded.toFixed(format.decimalPlaces);
  } else {
    fixed = String(num);
  }

  if (format.thousandsSeparator) {
    const [intPart = '', decPart] = fixed.split('.');
    const sign = intPart.startsWith('-') ? '-' : '';
    const digits = sign ? intPart.slice(1) : intPart;
    const withCommas = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    fixed = decPart !== undefined ? `${sign}${withCommas}.${decPart}` : `${sign}${withCommas}`;
  }

  return `${format.prefix}${fixed}${format.suffix}`;
};

/**
 * kintone フィールドオブジェクトから生の文字列値を抽出する。
 */
export const extractRawFieldString = (
  field: kintoneAPI.field.OneOf | undefined,
  arraySeparator = '、'
): string => {
  if (!field || field.value === null || field.value === undefined) {
    return '';
  }

  switch (field.type) {
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
      return Array.isArray(field.value) ? field.value.join(arraySeparator) : '';
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'STATUS_ASSIGNEE':
      return Array.isArray(field.value)
        ? field.value.map((item) => item.name || item.code).join(arraySeparator)
        : '';
    case 'CREATOR':
    case 'MODIFIER':
      return typeof field.value === 'object' && 'name' in field.value
        ? field.value.name || field.value.code
        : '';
    case 'FILE':
      return Array.isArray(field.value)
        ? field.value.map((item) => item.name).join(arraySeparator)
        : '';
    case 'RICH_TEXT': {
      if (typeof field.value !== 'string') return '';
      const entityMap: Record<string, string> = {
        nbsp: ' ',
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        '#39': "'",
      };
      return field.value
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li)>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_, key: string) => entityMap[key] ?? '')
        .trim();
    }
    case 'SUBTABLE':
      return '';
    default:
      return typeof field.value === 'string' || typeof field.value === 'number'
        ? String(field.value)
        : '';
  }
};

/**
 * 添付ファイルフィールドから指定インデックスの fileKey を取得する。
 */
export const extractAttachmentFileKey = (
  field: kintoneAPI.field.OneOf | undefined,
  attachmentIndex: number
): string | null => {
  if (field?.type !== 'FILE' || !Array.isArray(field.value)) {
    return null;
  }
  const target = field.value[attachmentIndex];
  return target && typeof target.fileKey === 'string' ? target.fileKey : null;
};

/**
 * kintone フィールド値を FieldFormat に従って表示文字列へ変換する。
 */
export const formatFieldValue = (
  field: kintoneAPI.field.OneOf | undefined,
  format: FieldFormat
): string => {
  const raw = extractRawFieldString(field, format.arraySeparator);
  if (raw === '') return '';

  switch (format.kind) {
    case 'number':
      return formatNumberString(raw, format);
    case 'date':
    case 'datetime': {
      const parts = parseKintoneDate(raw);
      if (!parts) return `${format.prefix}${raw}${format.suffix}`;
      return `${format.prefix}${formatDateComponents(parts, format.dateFormat)}${format.suffix}`;
    }
    default:
      return `${format.prefix}${raw}${format.suffix}`;
  }
};

/**
 * システムバインディング（ページ番号・当日日付・レコードIDなど）を解決する。
 */
export const resolveSystemBindingValue = (
  key: SystemBindingKey,
  format: FieldFormat,
  ctx: SystemContext
): string => {
  switch (key) {
    case 'page':
      return `${format.prefix}${ctx.page}${format.suffix}`;
    case 'totalPages':
      return `${format.prefix}${ctx.totalPages}${format.suffix}`;
    case 'pageOfTotal': {
      const rendered = format.pageNumberTemplate
        .replaceAll('{{page}}', String(ctx.page))
        .replaceAll('{{totalPages}}', String(ctx.totalPages));
      return `${format.prefix}${rendered}${format.suffix}`;
    }
    case 'today':
    case 'now': {
      const parts = {
        year: ctx.now.getFullYear(),
        month: ctx.now.getMonth() + 1,
        day: ctx.now.getDate(),
        hour: ctx.now.getHours(),
        minute: ctx.now.getMinutes(),
      };
      const pattern: DateFormatPattern =
        key === 'now' &&
        format.dateFormat !== 'yyyy/MM/dd HH:mm' &&
        format.dateFormat !== 'yyyy年M月d日 HH:mm'
          ? 'yyyy/MM/dd HH:mm'
          : format.dateFormat;
      return `${format.prefix}${formatDateComponents(parts, pattern)}${format.suffix}`;
    }
    case 'recordId':
      return `${format.prefix}${ctx.recordId}${format.suffix}`;
    case 'appId':
      return `${format.prefix}${ctx.appId}${format.suffix}`;
    case 'templateName':
      return `${format.prefix}${ctx.templateName}${format.suffix}`;
  }
};

/**
 * OSのファイル名に使えない禁止文字を安全な文字へ置換する。
 */
export const sanitizeFileName = (raw: string, fallback = 'report'): string => {
  const withoutControls = Array.from(raw, (ch) => (ch.charCodeAt(0) < 32 ? '_' : ch)).join('');
  const sanitized = withoutControls
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return sanitized === '' ? fallback : sanitized.slice(0, 180);
};

/**
 * ファイル名テンプレート（例: {{$templateName}}_{{顧客名}}_{{$id}}.pdf）を展開する。
 */
export const renderFileNameTemplate = (params: {
  template: string;
  record?: kintoneAPI.RecordData;
  recordId?: string;
  templateName: string;
  now?: Date;
  defaultExtension: '.pdf' | '.zip';
  part?: number;
  totalParts?: number;
}): string => {
  const {
    template,
    record,
    recordId = '',
    templateName,
    defaultExtension,
    part,
    totalParts,
  } = params;
  const now = params.now ?? new Date();
  const today = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;

  const raw = template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, token: string) => {
    switch (token) {
      case '$id':
        return recordId;
      case '$today':
        return today;
      case '$templateName':
        return templateName;
      case '$part':
        return part !== undefined ? String(part) : '';
      case '$totalParts':
        return totalParts !== undefined ? String(totalParts) : '';
      default:
        return record ? extractRawFieldString(record[token], '_') : '';
    }
  });

  const safe = sanitizeFileName(
    raw,
    `${sanitizeFileName(templateName, 'report')}${defaultExtension}`
  );
  return safe.toLowerCase().endsWith(defaultExtension) ? safe : `${safe}${defaultExtension}`;
};

/**
 * 分割出力時（totalParts > 1）に拡張子直前へ `_part1` 等のサフィックスを付与する。
 * 1 ファイルで収まる場合や、テンプレート側で展開された `{{$part}}` がサニタイズ後も残存している場合はそのまま返す。
 * 長いファイル名でもサフィックスと拡張子が切り捨てられないようベース名側をトリムする。
 */
export const applyPartSuffixToFileName = (params: {
  fileName: string;
  template: string;
  partIndex: number;
  totalParts: number;
  hasEffectivePartToken?: boolean;
}): string => {
  const { fileName, template, partIndex, totalParts, hasEffectivePartToken } = params;
  if (totalParts <= 1) {
    return fileName;
  }
  const hasPartToken = hasEffectivePartToken ?? /\{\{\s*\$part\s*\}\}/.test(template);
  if (hasPartToken) {
    return fileName;
  }

  const suffix = `_part${partIndex}`;
  const dotIdx = fileName.lastIndexOf('.');
  const stem = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  const ext = dotIdx > 0 ? fileName.slice(dotIdx) : '';
  const maxStemLength = Math.max(1, 180 - suffix.length - ext.length);
  return `${stem.slice(0, maxStemLength)}${suffix}${ext}`;
};

/**
 * ZIP内の同名ファイル衝突を避けるため、重複時は _2, _3 の連番を付与する。
 */
export const makeUniqueFileName = (fileName: string, usedNames: Set<string>): string => {
  const lower = fileName.toLowerCase();
  if (!usedNames.has(lower)) {
    usedNames.add(lower);
    return fileName;
  }

  const dotIdx = fileName.lastIndexOf('.');
  const stem = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  const ext = dotIdx > 0 ? fileName.slice(dotIdx) : '';

  let seq = 2;
  while (true) {
    const candidate = `${stem}_${seq}${ext}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    seq += 1;
  }
};

/**
 * バインディング定義が添付ファイル画像を必要とするか判定する。
 */
export const isAttachmentImageBinding = (binding: FieldBinding): boolean =>
  binding.format.kind === 'image' &&
  (binding.sourceType === 'field' || binding.sourceType === 'subtable-column');
