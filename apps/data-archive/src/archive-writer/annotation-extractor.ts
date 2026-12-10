import {
  type CanonicalComment,
  type CanonicalHistoryEntry,
  type CanonicalRecordBody,
  normalizeDateTimeForIndex,
  RECORD_BODY_FORMATS,
  type RecordBodyFormat,
} from '@herita/archive-format';

export type ExtractedCommentRow = {
  recordId: string;
  commentId: string;
  parentCommentId: string | null;
  authorId: string | null;
  authorName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  bodyFormat: RecordBodyFormat;
  body: string;
  mentionsJson: string | null;
  sourceRawJson: string | null;
};

export type ExtractedHistoryRow = {
  recordId: string;
  eventId: string;
  occurredAt: string | null;
  actorId: string | null;
  actorName: string | null;
  kind: string;
  summary: string | null;
  changesJson: string | null;
  sourceRawJson: string | null;
};

const KNOWN_BODY_FORMATS = new Set<string>(RECORD_BODY_FORMATS);

export const resolveBodyFormat = (format: string | null | undefined): RecordBodyFormat =>
  format && KNOWN_BODY_FORMATS.has(format) ? (format as RecordBodyFormat) : 'text';

export const stripHtmlForSearch = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const bodyToSearchText = (body: CanonicalRecordBody | null | undefined): string => {
  if (!body || typeof body.content !== 'string') return '';
  return resolveBodyFormat(body.format) === 'html'
    ? stripHtmlForSearch(body.content)
    : body.content.trim();
};

const stringifyOptional = (value: unknown): string | null =>
  value === undefined ? null : JSON.stringify(value);

const assertUniqueIds = (recordId: string, ids: readonly string[], label: string): void => {
  const seen = new Set<string>();
  for (const id of ids) {
    if (id.length === 0) {
      throw new Error(`Record "${recordId}" has a ${label} with an empty ID.`);
    }
    if (seen.has(id)) {
      throw new Error(`Record "${recordId}" has duplicate ${label} ID "${id}".`);
    }
    seen.add(id);
  }
};

const normalizeAnnotationTimestamp = (
  value: string | null | undefined,
  stats?: { invalidTemporalValueCount: number }
): string | null => {
  if (!value) return null;
  const normalized = normalizeDateTimeForIndex(value);
  if (normalized === null) {
    if (stats) stats.invalidTemporalValueCount++;
    return value;
  }
  return normalized;
};

export const extractCommentRows = (
  recordId: string,
  comments: readonly CanonicalComment[] | undefined,
  stats?: { invalidTemporalValueCount: number }
): ExtractedCommentRow[] => {
  if (!comments || comments.length === 0) return [];
  assertUniqueIds(
    recordId,
    comments.map((c) => c.commentId),
    'comment'
  );
  return comments.map((comment) => ({
    recordId,
    commentId: comment.commentId,
    parentCommentId: comment.parentCommentId ?? null,
    authorId: comment.author?.id ?? null,
    authorName: comment.author?.name ?? null,
    createdAt: normalizeAnnotationTimestamp(comment.createdAt, stats),
    updatedAt: normalizeAnnotationTimestamp(comment.updatedAt, stats),
    bodyFormat: resolveBodyFormat(comment.body?.format),
    body: typeof comment.body?.content === 'string' ? comment.body.content : '',
    mentionsJson:
      comment.mentions && comment.mentions.length > 0 ? JSON.stringify(comment.mentions) : null,
    sourceRawJson: stringifyOptional(comment.sourceRaw),
  }));
};

export const extractHistoryRows = (
  recordId: string,
  history: readonly CanonicalHistoryEntry[] | undefined,
  stats?: { invalidTemporalValueCount: number }
): ExtractedHistoryRow[] => {
  if (!history || history.length === 0) return [];
  assertUniqueIds(
    recordId,
    history.map((h) => h.eventId),
    'history event'
  );
  return history.map((entry) => ({
    recordId,
    eventId: entry.eventId,
    occurredAt: normalizeAnnotationTimestamp(entry.occurredAt, stats),
    actorId: entry.actor?.id ?? null,
    actorName: entry.actor?.name ?? null,
    kind: entry.kind.length > 0 ? entry.kind : 'other',
    summary: entry.summary ?? null,
    changesJson: entry.changes && entry.changes.length > 0 ? JSON.stringify(entry.changes) : null,
    sourceRawJson: stringifyOptional(entry.sourceRaw),
  }));
};

export const collectAnnotationSearchParts = (
  comments: readonly ExtractedCommentRow[],
  history: readonly ExtractedHistoryRow[]
): string[] => {
  const parts: string[] = [];
  for (const c of comments) {
    const text = c.bodyFormat === 'html' ? stripHtmlForSearch(c.body) : c.body.trim();
    if (text.length > 0) parts.push(text);
    if (c.authorName) parts.push(c.authorName);
  }
  for (const h of history) {
    if (h.summary) parts.push(h.summary);
  }
  return parts;
};
