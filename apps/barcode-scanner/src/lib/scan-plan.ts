import type { CodeKind, InputTarget } from '@/schema/plugin-config';

/** 入力先にできるフィールドの種類 */
export const INPUT_FIELD_TYPES = ['SINGLE_LINE_TEXT', 'MULTI_LINE_TEXT', 'NUMBER', 'LINK'] as const;

/** 一致を調べるフィールドにできる種類（「=」で検索できるもの） */
export const SEARCH_FIELD_TYPES = ['SINGLE_LINE_TEXT', 'NUMBER', 'LINK'] as const;

export type FieldInfo = {
  type: string;
  /** ルックアップのキーになっているフィールドなら true */
  lookup?: boolean;
};

/**
 * 読み取るコードの種類を zxing-wasm の formats に変換する。空配列はすべての種類。
 */
export const resolveFormats = (kind: CodeKind): string[] => {
  switch (kind) {
    case 'qr':
      return ['QRCode', 'MicroQRCode', 'RMQRCode'];
    case 'barcode':
      return ['AllLinear'];
    default:
      return [];
  }
};

/**
 * 設定画面で入力された区切り文字を実際の文字に直す。\t はタブ、\n は改行。
 */
export const resolveSeparator = (raw: string): string =>
  raw.replace(/\\t/g, '\t').replace(/\\n/g, '\n');

/**
 * 読み取った値を区切り文字で分ける。区切り文字が空なら分けない。
 * 改行は CRLF も LF として扱う。
 */
export const splitScannedText = (text: string, rawSeparator: string): string[] => {
  const separator = resolveSeparator(rawSeparator);
  if (separator === '') {
    return [text];
  }
  const normalized = separator === '\n' ? text.replace(/\r\n/g, '\n') : text;
  return normalized.split(separator);
};

/**
 * kintone の数値フィールド・クエリ数値リテラルに入れられる形に整える。
 * 前後の空白と3桁区切りのカンマは取り除く。指数表記や先頭の + など kintone 非対応の形式は null。
 */
export const toNumberText = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return trimmed;
  }
  if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(trimmed)) {
    return trimmed.replace(/,/g, '');
  }
  return null;
};

export type FieldUpdate = {
  fieldCode: string;
  value: string;
  lookup: boolean;
};

export type SkippedTarget = {
  fieldCode: string;
  reason: 'notNumber' | 'unsupported' | 'missing';
};

export type FieldUpdatePlan = {
  updates: FieldUpdate[];
  skipped: SkippedTarget[];
  /** 入力先より多く分けられた値の数（入れる場所がなかったもの） */
  extraParts: number;
};

/**
 * 読み取った値を、どのフィールドにどの値で入れるかを決める。
 * 区切り文字があれば、分けた順に入力先へ入れる。足りない入力先には何も入れない。
 */
export const planFieldUpdates = (params: {
  text: string;
  separator: string;
  targets: InputTarget[];
  fields: Record<string, FieldInfo | undefined>;
}): FieldUpdatePlan => {
  const { text, separator, fields } = params;
  const targets = params.targets.filter((target) => target.fieldCode.trim() !== '');
  const parts = splitScannedText(text, separator);
  const updates: FieldUpdate[] = [];
  const skipped: SkippedTarget[] = [];

  targets.forEach((target, index) => {
    const part = parts[index];
    if (part === undefined) {
      return;
    }
    const field = fields[target.fieldCode];
    if (!field) {
      skipped.push({ fieldCode: target.fieldCode, reason: 'missing' });
      return;
    }
    if (!(INPUT_FIELD_TYPES as readonly string[]).includes(field.type)) {
      skipped.push({ fieldCode: target.fieldCode, reason: 'unsupported' });
      return;
    }
    const isMultiValuePart = separator === '';
    let value = field.type === 'MULTI_LINE_TEXT' && isMultiValuePart ? part : part.trim();
    if (field.type === 'NUMBER') {
      const number = toNumberText(value);
      if (number === null) {
        skipped.push({ fieldCode: target.fieldCode, reason: 'notNumber' });
        return;
      }
      value = number;
    }
    updates.push({ fieldCode: target.fieldCode, value, lookup: field.lookup === true });
  });

  return { updates, skipped, extraParts: Math.max(0, parts.length - targets.length) };
};

/**
 * kintone のクエリ文字列の中に入れる値をエスケープする。
 */
export const escapeQueryString = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * 検索対象フィールドへ入力・検索できる値へ正規化する。
 * 非対応フィールド、空文字、改行入り（1行文字列/リンク）、非数値（数値フィールド）は null。
 */
export const normalizePrefillValue = (fieldType: string, rawValue: string): string | null => {
  if (!(SEARCH_FIELD_TYPES as readonly string[]).includes(fieldType)) {
    return null;
  }
  const value = rawValue.trim();
  if (value === '') {
    return null;
  }
  if (fieldType === 'NUMBER') {
    return toNumberText(value);
  }
  if (/[\r\n]/.test(value)) {
    return null;
  }
  return value;
};

/**
 * 読み取った値と一致するレコードを探すクエリを作る。
 * 数値フィールドで数値として読めない値や、改行入り文字列、非対応フィールドなら null。
 */
export const buildSearchQuery = (params: {
  fieldCode: string;
  fieldType: string;
  value: string;
}): string | null => {
  const { fieldCode, fieldType } = params;
  const normalized = normalizePrefillValue(fieldType, params.value);
  if (normalized === null) {
    return null;
  }
  if (fieldType === 'NUMBER') {
    return `${fieldCode} = ${normalized}`;
  }
  return `${fieldCode} = "${escapeQueryString(normalized)}"`;
};

type UrlParams = {
  origin: string;
  appId: string | number;
  guestSpaceId?: string | number | null;
  mobile: boolean;
};

const appBase = ({ origin, appId, guestSpaceId, mobile }: UrlParams): string => {
  const guest = guestSpaceId ? `/guest/${guestSpaceId}` : '';
  return `${origin}/k${guest}${mobile ? '/m' : ''}/${appId}`;
};

/** レコード詳細画面の URL */
export const buildRecordUrl = (params: UrlParams & { recordId: string | number }): string =>
  params.mobile
    ? `${appBase(params)}/show?record=${params.recordId}`
    : `${appBase(params)}/show#record=${params.recordId}`;

/** レコード作成画面の URL */
export const buildCreateUrl = (params: UrlParams): string => `${appBase(params)}/edit`;

// ─── 作成画面への値の受け渡し ─────────────────────

export type PendingPrefill = {
  appId: string;
  fieldCode: string;
  value: string;
  createdAt: number;
};

/** 受け渡しの有効期限（作成画面を開くまでの猶予） */
export const PREFILL_TTL_MS = 2 * 60 * 1000;

export const prefillStorageKey = (pluginId: string): string => `${pluginId}:pending-prefill`;

/**
 * 保存しておいた受け渡し値のうち、このアプリ向けで期限内のものだけを返す。
 */
export const readPendingPrefill = (params: {
  raw: string | null;
  appId: string;
  now: number;
}): PendingPrefill | null => {
  if (!params.raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(params.raw) as Partial<PendingPrefill>;
    if (
      typeof parsed.appId !== 'string' ||
      typeof parsed.fieldCode !== 'string' ||
      typeof parsed.value !== 'string' ||
      typeof parsed.createdAt !== 'number'
    ) {
      return null;
    }
    if (parsed.appId !== params.appId) {
      return null;
    }
    if (params.now - parsed.createdAt > PREFILL_TTL_MS || params.now < parsed.createdAt) {
      return null;
    }
    return parsed as PendingPrefill;
  } catch {
    return null;
  }
};
