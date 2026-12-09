import { z } from 'zod';
import { type OpenEnumValue, openEnum } from './open-enum';

/**
 * herita 標準フィールド型（サービス非依存の正規化型体系）の既知値一覧。
 * 将来のマイナーバージョンで値が追加されうるため、読み取り側は未知の型を `json` として扱う。
 */
export const CANONICAL_FIELD_TYPES = [
  'text',
  'multiline_text',
  'rich_text',
  'link',
  'email',
  'phone',
  'number',
  'currency',
  'percent',
  'duration',
  'rating',
  'boolean',
  'date',
  'time',
  'datetime',
  'single_select',
  'multi_select',
  'user',
  'group',
  'reference',
  'file',
  'subtable',
  'related_list',
  'address',
  'geo',
  'autonumber',
  'json',
  'record_id',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
] as const;

/** 書き込み側（エクスポーター）向けの厳格な標準型スキーマ。 */
export const CanonicalFieldTypeSchema = z.enum(CANONICAL_FIELD_TYPES);
export type CanonicalFieldType = z.infer<typeof CanonicalFieldTypeSchema>;

/** ファイル上のフィールド型（未知の将来型を保持する開いた列挙）。 */
export const FieldTypeSchema = openEnum(CANONICAL_FIELD_TYPES);
export type FieldType = OpenEnumValue<CanonicalFieldType>;

const CANONICAL_FIELD_TYPE_SET = new Set<string>(CANONICAL_FIELD_TYPES);

export const isCanonicalFieldType = (type: string): type is CanonicalFieldType =>
  CANONICAL_FIELD_TYPE_SET.has(type);

/**
 * フィールド型を本実装が解釈できる標準型へ解決する。未知の将来型は仕様どおり `json` として扱う。
 */
export const resolveFieldType = (type: string | null | undefined): CanonicalFieldType =>
  type && isCanonicalFieldType(type) ? type : 'json';

export const ENTITY_KINDS = ['user', 'group', 'organization', 'bot'] as const;
export type EntityKind = OpenEnumValue<(typeof ENTITY_KINDS)[number]>;

export type CanonicalEntity = {
  id: string;
  name?: string | null;
  code?: string | null;
  email?: string | null;
  kind?: EntityKind | null;
};

export type CanonicalFileRef = {
  /** アーカイブ内部の添付ファイルID（`attachments.attachment_id` との 1 対 1 対応用・任意） */
  attachmentId?: string | null;
  sourceFileId?: string | null;
  name: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type CanonicalSubtableRow = {
  rowId: string;
  fields: Record<string, CanonicalFieldValue>;
};

export type CanonicalReferenceValue = {
  key: string;
  targetSourceCollectionId?: string | null;
  targetNamespace?: string | null;
  targetSourceSystemId?: string | null;
  label?: string | null;
};

export type CanonicalCurrencyValue = {
  amount: string | number;
  /** ISO 4217 通貨コード（例: "JPY", "USD"） */
  currency: string;
};

export type CanonicalAddress = {
  formatted?: string | null;
  street?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
};

export type CanonicalGeoPoint = {
  lat: number;
  lng: number;
};

export type CanonicalFieldValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | CanonicalEntity
  | CanonicalEntity[]
  | CanonicalFileRef[]
  | CanonicalSubtableRow[]
  | CanonicalReferenceValue
  | Array<string | CanonicalReferenceValue>
  | CanonicalCurrencyValue
  | CanonicalAddress
  | CanonicalGeoPoint
  | Record<string, unknown>
  | unknown[];

/** レコード本文・コメント本文の書式。未知の書式はプレーンテキストとして扱う。 */
export const RECORD_BODY_FORMATS = ['text', 'markdown', 'html', 'json'] as const;
export type RecordBodyFormat = (typeof RECORD_BODY_FORMATS)[number];

export type CanonicalRecordBody = {
  format: RecordBodyFormat;
  content: string;
};

export type CanonicalComment = {
  commentId: string;
  parentCommentId?: string | null;
  author?: CanonicalEntity | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  body: CanonicalRecordBody;
  mentions?: CanonicalEntity[];
  attachments?: CanonicalFileRef[];
  sourceRaw?: unknown;
};

export const HISTORY_EVENT_KINDS = [
  'created',
  'updated',
  'deleted',
  'restored',
  'status_changed',
  'assigned',
  'commented',
  'other',
] as const;
export type HistoryEventKind = OpenEnumValue<(typeof HISTORY_EVENT_KINDS)[number]>;

export type CanonicalHistoryChange = {
  fieldCode: string;
  before?: CanonicalFieldValue;
  after?: CanonicalFieldValue;
};

export type CanonicalHistoryEntry = {
  eventId: string;
  occurredAt?: string | null;
  actor?: CanonicalEntity | null;
  kind: HistoryEventKind;
  summary?: string | null;
  changes?: CanonicalHistoryChange[];
  sourceRaw?: unknown;
};

export type CanonicalRecordInput = {
  recordId: string;
  revision?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  creator?: CanonicalEntity | null;
  modifier?: CanonicalEntity | null;
  fields: Record<string, CanonicalFieldValue>;
  body?: CanonicalRecordBody | null;
  attachments?: CanonicalFileRef[];
  comments?: CanonicalComment[];
  history?: CanonicalHistoryEntry[];
  sourceRaw?: unknown;
};
