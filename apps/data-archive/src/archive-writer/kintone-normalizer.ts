import {
  ARCHIVE_FORMAT_VERSION,
  type CanonicalComment,
  type CanonicalEntity,
  type CanonicalFieldType,
  type CanonicalFieldValue,
  type CanonicalFileRef,
  type CanonicalRecordInput,
  type CanonicalSubtableRow,
  type NormalizedField,
  type NormalizedLayoutFile,
  type NormalizedLayoutSection,
  type NormalizedView,
  type NormalizedViewsFile,
  type RelationFilterExpr,
  type RelationFilterScalar,
  type RelationSortClause,
  resolveFieldType,
  type SourceFilterMeta,
} from '@herita/archive-format';

export type RawKintoneFieldValue = {
  type: string;
  value: unknown;
};

export type RawKintoneRecord = Record<string, RawKintoneFieldValue>;

const KINTONE_TYPE_MAP: Record<string, CanonicalFieldType> = {
  SINGLE_LINE_TEXT: 'text',
  MULTI_LINE_TEXT: 'multiline_text',
  RICH_TEXT: 'rich_text',
  LINK: 'link',
  NUMBER: 'number',
  CALC: 'number',
  DATE: 'date',
  TIME: 'time',
  DATETIME: 'datetime',
  DROP_DOWN: 'single_select',
  RADIO_BUTTON: 'single_select',
  STATUS: 'single_select',
  CHECK_BOX: 'multi_select',
  MULTI_SELECT: 'multi_select',
  CATEGORY: 'multi_select',
  USER_SELECT: 'user',
  STATUS_ASSIGNEE: 'user',
  ORGANIZATION_SELECT: 'group',
  GROUP_SELECT: 'group',
  FILE: 'file',
  SUBTABLE: 'subtable',
  REFERENCE_TABLE: 'related_list',
  // 主キー（$id）とアプリコード付きの表示用採番値（レコード番号）を区別する
  __ID__: 'record_id',
  RECORD_NUMBER: 'autonumber',
  CREATED_TIME: 'created_at',
  UPDATED_TIME: 'updated_at',
  CREATOR: 'created_by',
  MODIFIER: 'updated_by',
};

/**
 * kintone レコードの主キー `$id` を表す正規化フィールド定義。
 * kintone のフォーム設定 API は `$id` を返さないため、主キーでのソート・フィルター・照合に使えるよう補う。
 */
export const KINTONE_RECORD_ID_FIELD: NormalizedField = {
  code: '$id',
  label: 'レコードID',
  type: 'record_id',
  sourceType: '__ID__',
};

export type KintoneFieldTypeOptions = {
  /** `CALC` フィールドの表示形式（`DATE` / `DATETIME` / `DATE_TIME` / `TIME` 等） */
  format?: string | null;
  /** `LINK` フィールドのプロトコル（`WEB` / `CALL` / `MAIL`） */
  protocol?: string | null;
};

/**
 * kintone のフィールド型名を herita 正規化フィールド型へ変換する。
 * - `CALC` は `format` に応じて日付・日時・時刻・数値へ振り分ける
 * - `LINK` は `protocol` に応じて URL・電話番号・メールアドレスへ振り分ける
 */
export const mapKintoneFieldType = (
  kintoneType: string,
  options: KintoneFieldTypeOptions = {}
): CanonicalFieldType => {
  if (kintoneType === 'CALC') {
    switch (options.format) {
      case 'DATE':
        return 'date';
      case 'DATETIME':
      case 'DATE_TIME':
        return 'datetime';
      case 'TIME':
        return 'time';
      case 'HOUR_MINUTE':
      case 'DAY_HOUR_MINUTE':
        return 'text';
      default:
        return 'number';
    }
  }
  if (kintoneType === 'LINK') {
    if (options.protocol === 'CALL') return 'phone';
    if (options.protocol === 'MAIL') return 'email';
    return 'link';
  }
  return KINTONE_TYPE_MAP[kintoneType] ?? 'json';
};

const isRecordObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const toEntity = (raw: unknown): CanonicalEntity | null => {
  if (!isRecordObject(raw)) return null;
  const code = typeof raw.code === 'string' && raw.code.length > 0 ? raw.code : undefined;
  const name = typeof raw.name === 'string' && raw.name.length > 0 ? raw.name : undefined;
  const id = code ?? name;
  if (!id) return null;
  return {
    id,
    ...(name !== undefined ? { name } : {}),
    ...(code !== undefined ? { code } : {}),
  };
};

const convertKintoneFieldValue = (field: RawKintoneFieldValue): CanonicalFieldValue => {
  const { type, value } = field;
  if (value === null || value === undefined) return null;

  if (type === 'CREATOR' || type === 'MODIFIER') {
    return toEntity(value);
  }

  if (
    type === 'USER_SELECT' ||
    type === 'ORGANIZATION_SELECT' ||
    type === 'GROUP_SELECT' ||
    type === 'STATUS_ASSIGNEE'
  ) {
    if (!Array.isArray(value)) return [];
    const entities: CanonicalEntity[] = [];
    for (const item of value) {
      const entity = toEntity(item);
      if (entity) entities.push(entity);
    }
    return entities;
  }

  if (type === 'FILE') {
    if (!Array.isArray(value)) return [];
    const files: CanonicalFileRef[] = [];
    for (const item of value) {
      if (!isRecordObject(item)) continue;
      const sizeNum =
        typeof item.size === 'number'
          ? item.size
          : typeof item.size === 'string' &&
              item.size.trim() !== '' &&
              Number.isFinite(Number(item.size))
            ? Number(item.size)
            : null;
      files.push({
        sourceFileId: typeof item.fileKey === 'string' ? item.fileKey : null,
        name: typeof item.name === 'string' && item.name.length > 0 ? item.name : 'file',
        mimeType: typeof item.contentType === 'string' ? item.contentType : null,
        sizeBytes: sizeNum,
      });
    }
    return files;
  }

  if (type === 'SUBTABLE') {
    if (!Array.isArray(value)) return [];
    const rows: CanonicalSubtableRow[] = [];
    for (let i = 0; i < value.length; i++) {
      const row = value[i];
      if (!isRecordObject(row) || !isRecordObject(row.value)) continue;
      const rowId =
        typeof row.id === 'string' && row.id.length > 0
          ? row.id
          : typeof row.id === 'number' && Number.isFinite(row.id)
            ? String(row.id)
            : String(i + 1);
      const subFields: Record<string, CanonicalFieldValue> = {};
      for (const [subCode, subField] of Object.entries(row.value)) {
        if (isRecordObject(subField) && typeof subField.type === 'string') {
          subFields[subCode] = convertKintoneFieldValue(subField as RawKintoneFieldValue);
        }
      }
      rows.push({ rowId, fields: subFields });
    }
    return rows;
  }

  if (type === 'CHECK_BOX' || type === 'MULTI_SELECT' || type === 'CATEGORY') {
    if (!Array.isArray(value)) return [];
    return value.filter((v): v is string => typeof v === 'string');
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  return value as CanonicalFieldValue;
};

const findKintoneSystemField = (
  record: RawKintoneRecord,
  type: string
): RawKintoneFieldValue | undefined => {
  for (const field of Object.values(record)) {
    if (field && field.type === type) return field;
  }
  return undefined;
};

/**
 * kintone REST API のレコードオブジェクトを herita 正規化レコード（`CanonicalRecordInput`）へ変換する。
 * 主キー `$id` を `fields.$id` へ格納し、元レコードは無加工のまま `sourceRaw` に可逆保持する。
 */
export const convertKintoneRecordToCanonical = (
  rawRecord: RawKintoneRecord,
  fallbackIndex = 0
): CanonicalRecordInput => {
  const idField = rawRecord.$id ?? findKintoneSystemField(rawRecord, '__ID__');
  const recordId =
    typeof idField?.value === 'string' && idField.value.length > 0
      ? idField.value
      : typeof idField?.value === 'number' && Number.isFinite(idField.value)
        ? String(idField.value)
        : `unknown-${fallbackIndex + 1}`;

  const revField = rawRecord.$revision ?? findKintoneSystemField(rawRecord, '__REVISION__');
  const revision =
    typeof revField?.value === 'string' && revField.value.length > 0
      ? revField.value
      : typeof revField?.value === 'number' && Number.isFinite(revField.value)
        ? String(revField.value)
        : null;

  const createdField = findKintoneSystemField(rawRecord, 'CREATED_TIME');
  const updatedField = findKintoneSystemField(rawRecord, 'UPDATED_TIME');
  const creatorField = findKintoneSystemField(rawRecord, 'CREATOR');
  const modifierField = findKintoneSystemField(rawRecord, 'MODIFIER');

  // 主キー `$id` は `record_id` 型フィールドとしても保持し、ソート・フィルター・照合で参照できるようにする
  const fields: Record<string, CanonicalFieldValue> = { $id: recordId };
  for (const [code, field] of Object.entries(rawRecord)) {
    if (!field || code === '$id' || code === '$revision') continue;
    fields[code] = convertKintoneFieldValue(field);
  }

  return {
    recordId,
    revision,
    createdAt: typeof createdField?.value === 'string' ? createdField.value : null,
    updatedAt: typeof updatedField?.value === 'string' ? updatedField.value : null,
    creator: creatorField ? toEntity(creatorField.value) : null,
    modifier: modifierField ? toEntity(modifierField.value) : null,
    fields,
    sourceRaw: rawRecord,
  };
};

const KINTONE_MENTION_KIND_MAP: Record<string, 'user' | 'group' | 'organization'> = {
  USER: 'user',
  GROUP: 'group',
  ORGANIZATION: 'organization',
};

const toMentionEntity = (raw: unknown): CanonicalEntity | null => {
  if (!isRecordObject(raw) || typeof raw.code !== 'string' || raw.code.length === 0) return null;
  const kind = typeof raw.type === 'string' ? KINTONE_MENTION_KIND_MAP[raw.type] : undefined;
  return { id: raw.code, code: raw.code, ...(kind ? { kind } : {}) };
};

export const convertKintoneCommentsToCanonical = (commentsRaw: unknown): CanonicalComment[] => {
  const list = Array.isArray(commentsRaw)
    ? commentsRaw
    : isRecordObject(commentsRaw) && Array.isArray(commentsRaw.comments)
      ? commentsRaw.comments
      : [];
  const comments: CanonicalComment[] = [];
  for (const item of list) {
    if (!isRecordObject(item)) continue;
    const commentId =
      typeof item.id === 'string' || typeof item.id === 'number' ? String(item.id) : '';
    if (commentId.length === 0) continue;
    const mentions = Array.isArray(item.mentions)
      ? item.mentions.map(toMentionEntity).filter((m): m is CanonicalEntity => m !== null)
      : [];
    comments.push({
      commentId,
      author: toEntity(item.creator),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
      body: { format: 'text', content: typeof item.text === 'string' ? item.text : '' },
      ...(mentions.length > 0 ? { mentions } : {}),
      sourceRaw: item,
    });
  }
  return comments;
};

export const extractKintoneGroupLabels = (sourceSchema: unknown): Record<string, string> => {
  const labels: Record<string, string> = {};
  if (!isRecordObject(sourceSchema)) return labels;
  const props = isRecordObject(sourceSchema.properties) ? sourceSchema.properties : sourceSchema;
  for (const [key, value] of Object.entries(props)) {
    if (!isRecordObject(value) || value.type !== 'GROUP') continue;
    const code = typeof value.code === 'string' && value.code.length > 0 ? value.code : key;
    if (typeof value.label === 'string' && value.label.length > 0) {
      labels[code] = value.label;
    }
  }
  return labels;
};

export const convertKintoneLayoutToNormalized = (
  archiveCollectionId: string,
  layoutRaw: unknown,
  schemaFields: readonly NormalizedField[],
  options?: {
    groupLabels?: Readonly<Record<string, string>>;
    sourceSchema?: unknown;
  }
): NormalizedLayoutFile => {
  const fieldByCode = new Map(schemaFields.map((f) => [f.code, f]));
  const groupLabels: Record<string, string> = {
    ...(options?.sourceSchema ? extractKintoneGroupLabels(options.sourceSchema) : {}),
    ...(options?.groupLabels ?? {}),
  };
  const sections: NormalizedLayoutSection[] = [];
  const placed = new Set<string>();

  const extractRowCodes = (rawFields: unknown): string[] => {
    if (!Array.isArray(rawFields)) return [];
    const codes: string[] = [];
    for (const item of rawFields) {
      if (!isRecordObject(item)) continue;
      const code = item.code;
      if (typeof code === 'string' && fieldByCode.has(code) && !placed.has(code)) {
        const field = fieldByCode.get(code)!;
        if (resolveFieldType(field.type) === 'related_list') continue;
        placed.add(code);
        codes.push(code);
      }
    }
    return codes;
  };

  if (isRecordObject(layoutRaw) || Array.isArray(layoutRaw)) {
    const rawList =
      !Array.isArray(layoutRaw) && Array.isArray(layoutRaw.layout)
        ? layoutRaw.layout
        : Array.isArray(layoutRaw)
          ? layoutRaw
          : [];

    for (const block of rawList) {
      if (!isRecordObject(block)) continue;
      if (block.type === 'ROW') {
        const fieldCodes = extractRowCodes(block.fields);
        if (fieldCodes.length > 0) {
          sections.push({ kind: 'row', fieldCodes });
        }
      } else if (block.type === 'GROUP' && Array.isArray(block.layout)) {
        const rows: Array<{ fieldCodes: string[] }> = [];
        for (const inner of block.layout) {
          if (isRecordObject(inner) && inner.type === 'ROW') {
            const fieldCodes = extractRowCodes(inner.fields);
            if (fieldCodes.length > 0) rows.push({ fieldCodes });
          }
        }
        if (rows.length > 0) {
          const code =
            typeof block.code === 'string' && block.code.length > 0
              ? block.code
              : `group-${sections.length}`;
          const label =
            typeof block.label === 'string' && block.label.length > 0
              ? block.label
              : (groupLabels[code] ?? fieldByCode.get(code)?.label ?? code);
          sections.push({ kind: 'group', code, label, rows });
        }
      } else if (block.type === 'SUBTABLE' && typeof block.code === 'string') {
        const field = fieldByCode.get(block.code);
        if (field && !placed.has(block.code)) {
          placed.add(block.code);
          let displayFields: string[] | undefined;
          if (
            Array.isArray(block.fields) &&
            field.subtableFields &&
            field.subtableFields.length > 0
          ) {
            const validSubCodes = new Set(field.subtableFields.map((sf) => sf.code));
            const seenSubCodes = new Set<string>();
            const ordered: string[] = [];
            for (const item of block.fields) {
              if (!isRecordObject(item) || typeof item.code !== 'string') continue;
              if (validSubCodes.has(item.code) && !seenSubCodes.has(item.code)) {
                seenSubCodes.add(item.code);
                ordered.push(item.code);
              }
            }
            if (ordered.length > 0) {
              displayFields = ordered;
            }
          }
          sections.push({
            kind: 'subtable',
            fieldCode: block.code,
            ...(displayFields ? { displayFields } : {}),
          });
        }
      }
    }
  }

  return {
    formatVersion: ARCHIVE_FORMAT_VERSION,
    archiveCollectionId,
    sections,
  };
};

export const convertKintoneViewsToNormalized = (
  archiveCollectionId: string,
  viewsRaw: unknown,
  schemaFields: readonly NormalizedField[]
): NormalizedViewsFile => {
  const validCodes = new Set(
    schemaFields.filter((f) => resolveFieldType(f.type) !== 'related_list').map((f) => f.code)
  );
  const collected: Array<{ index: number; view: NormalizedView }> = [];

  if (isRecordObject(viewsRaw)) {
    const viewsObj = isRecordObject(viewsRaw.views) ? viewsRaw.views : viewsRaw;
    for (const [key, rawView] of Object.entries(viewsObj)) {
      if (!isRecordObject(rawView)) continue;
      if (rawView.type !== 'LIST' || !Array.isArray(rawView.fields)) continue;
      const fields = rawView.fields.filter(
        (code): code is string => typeof code === 'string' && validCodes.has(code)
      );
      if (fields.length === 0) continue;
      const index = Number.isFinite(Number(rawView.index)) ? Number(rawView.index) : 999;
      const sort =
        typeof rawView.sort === 'string' ? parseKintoneSortToRelationSort(rawView.sort) : undefined;
      const parsedFilter =
        typeof rawView.filterCond === 'string'
          ? parseKintoneFilterToRelationFilter(rawView.filterCond)
          : undefined;
      collected.push({
        index,
        view: {
          id:
            typeof rawView.id === 'string' && rawView.id.length > 0
              ? rawView.id
              : key || `view-${collected.length}`,
          name: typeof rawView.name === 'string' && rawView.name.length > 0 ? rawView.name : key,
          kind: 'list',
          fields,
          ...(parsedFilter?.filter ? { filter: parsedFilter.filter } : {}),
          ...(parsedFilter?.sourceFilter ? { sourceFilter: parsedFilter.sourceFilter } : {}),
          ...(sort && sort.length > 0 ? { sort } : {}),
        },
      });
    }
  }

  collected.sort((a, b) => a.index - b.index);
  const views = collected.map((item, idx) => ({
    ...item.view,
    ...(idx === 0 ? { isDefault: true } : {}),
  }));

  return {
    formatVersion: ARCHIVE_FORMAT_VERSION,
    archiveCollectionId,
    views,
  };
};

// --- kintone クエリ文字列 → herita 構造化 AST 変換 ---
// `$id` 等のフィールドコードは変換せずそのまま用いる（主キーは schema.json の `record_id` 型フィールドで表す）。

type Token =
  | { type: 'ident'; value: string }
  | { type: 'string'; value: string }
  | { type: 'number'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'eof' };

const isIdentStart = (ch: string): boolean =>
  /[A-Za-z_$\u3001-\u9FFF\uF900-\uFAFF\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\uFF66-\uFF9F]/.test(
    ch
  );
const isIdentPart = (ch: string): boolean =>
  /[A-Za-z0-9_$\u3001-\u9FFF\uF900-\uFAFF\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\uFF66-\uFF9F]/.test(
    ch
  );

const tokenizeKintoneQuery = (
  input: string
): { ok: true; tokens: Token[] } | { ok: false; detail: string } => {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (two === '!=' || two === '<=' || two === '>=') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = '';
      let closed = false;
      while (i < input.length) {
        const c = input[i]!;
        if (c === '\\' && i + 1 < input.length) {
          str += input[i + 1]!;
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          closed = true;
          break;
        }
        str += c;
        i++;
      }
      if (!closed) {
        return { ok: false, detail: '文字列リテラルが閉じられていません。' };
      }
      tokens.push({ type: 'string', value: str });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '-' && i + 1 < input.length && /[0-9]/.test(input[i + 1]!))) {
      let numStr = ch;
      i++;
      while (i < input.length && /[0-9.]/.test(input[i]!)) {
        numStr += input[i]!;
        i++;
      }
      tokens.push({ type: 'number', value: numStr });
      continue;
    }
    if (isIdentStart(ch)) {
      let ident = ch;
      i++;
      while (i < input.length && isIdentPart(input[i]!)) {
        ident += input[i]!;
        i++;
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    return { ok: false, detail: `未対応の文字 "${ch}" が含まれています。` };
  }

  tokens.push({ type: 'eof' });
  return { ok: true, tokens };
};

class KintoneFilterParser {
  readonly #tokens: Token[];
  #pos = 0;

  constructor(tokens: Token[]) {
    this.#tokens = tokens;
  }

  #peek(offset = 0): Token {
    return this.#tokens[this.#pos + offset] ?? { type: 'eof' };
  }

  #advance(): Token {
    const tok = this.#peek();
    if (tok.type !== 'eof') this.#pos++;
    return tok;
  }

  parse(): RelationFilterExpr | null {
    if (this.#peek().type === 'eof') return null;
    const expr = this.#parseOr();
    if (this.#peek().type !== 'eof') {
      throw new Error(`予期しないトークンが末尾に残っています (${this.#peek().type})。`);
    }
    return expr;
  }

  #parseOr(): RelationFilterExpr {
    const conditions: RelationFilterExpr[] = [this.#parseAnd()];
    while (
      this.#peek().type === 'ident' &&
      (this.#peek() as { value: string }).value.toLowerCase() === 'or'
    ) {
      this.#advance();
      conditions.push(this.#parseAnd());
    }
    return conditions.length === 1 ? conditions[0]! : { op: 'or', conditions };
  }

  #parseAnd(): RelationFilterExpr {
    const conditions: RelationFilterExpr[] = [this.#parsePrimary()];
    while (
      this.#peek().type === 'ident' &&
      (this.#peek() as { value: string }).value.toLowerCase() === 'and'
    ) {
      this.#advance();
      conditions.push(this.#parsePrimary());
    }
    return conditions.length === 1 ? conditions[0]! : { op: 'and', conditions };
  }

  #parsePrimary(): RelationFilterExpr {
    if (this.#peek().type === 'lparen') {
      this.#advance();
      const inner = this.#parseOr();
      if (this.#peek().type !== 'rparen') {
        throw new Error('閉じ括弧 ")" が不足しています。');
      }
      this.#advance();
      return inner;
    }

    const fieldTok = this.#advance();
    if (fieldTok.type !== 'ident') {
      throw new Error('フィールドコードが必要です。');
    }
    const fieldCode = fieldTok.value;
    const opTok = this.#advance();

    if (opTok.type === 'op') {
      const scalar = this.#parseScalar();
      if (scalar === '' && opTok.value === '=') return { op: 'is_empty', fieldCode };
      if (scalar === '' && opTok.value === '!=') return { op: 'is_not_empty', fieldCode };
      const opMap: Record<string, 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte'> = {
        '=': 'eq',
        '!=': 'neq',
        '<': 'lt',
        '<=': 'lte',
        '>': 'gt',
        '>=': 'gte',
      };
      const mapped = opMap[opTok.value];
      if (!mapped) throw new Error(`未対応の演算子 "${opTok.value}" です。`);
      return { op: mapped, fieldCode, value: scalar };
    }

    if (opTok.type === 'ident') {
      const lower = opTok.value.toLowerCase();
      if (lower === 'in') {
        return { op: 'in', fieldCode, value: this.#parseList() };
      }
      if (lower === 'like') {
        return { op: 'contains', fieldCode, value: this.#parseScalar() };
      }
      if (lower === 'not') {
        const next = this.#advance();
        if (next.type === 'ident') {
          const nextLower = next.value.toLowerCase();
          if (nextLower === 'in') return { op: 'not_in', fieldCode, value: this.#parseList() };
          if (nextLower === 'like') {
            return { op: 'not_contains', fieldCode, value: this.#parseScalar() };
          }
        }
        throw new Error('未対応の "not" 演算子です。');
      }
      throw new Error(`未対応の演算子 "${opTok.value}" です。`);
    }

    throw new Error('比較演算子が必要です。');
  }

  #parseScalar(): RelationFilterScalar {
    const tok = this.#peek();
    if (tok.type === 'string') {
      this.#advance();
      return tok.value;
    }
    if (tok.type === 'number') {
      this.#advance();
      const num = Number(tok.value);
      if (!Number.isFinite(num)) {
        throw new Error(`数値リテラルが不正です: ${tok.value}`);
      }
      return num;
    }
    if (tok.type === 'ident') {
      if (this.#peek(1).type === 'lparen') {
        throw new Error(`動的関数 ${tok.value}() はアーカイブの静的評価に対応していません。`);
      }
      throw new Error(`動的な識別子 "${tok.value}" の評価には対応していません。`);
    }
    throw new Error('比較対象の値が不正です。');
  }

  #parseList(): RelationFilterScalar[] {
    if (this.#peek().type !== 'lparen') {
      throw new Error('リスト演算子の右辺は括弧リスト "(...)" が必要です。');
    }
    this.#advance();
    const items: RelationFilterScalar[] = [];
    if (this.#peek().type !== 'rparen') {
      items.push(this.#parseScalar());
      while (this.#peek().type === 'comma') {
        this.#advance();
        items.push(this.#parseScalar());
      }
    }
    if (this.#peek().type !== 'rparen') {
      throw new Error('リストの閉じ括弧 ")" が不足しています。');
    }
    this.#advance();
    return items;
  }
}

export const parseKintoneFilterToRelationFilter = (
  filterCond: string | null | undefined
): { filter?: RelationFilterExpr; sourceFilter?: SourceFilterMeta } => {
  const trimmed = filterCond?.trim() ?? '';
  if (trimmed.length === 0) {
    return {};
  }

  const tokenized = tokenizeKintoneQuery(trimmed);
  if (!tokenized.ok) {
    return {
      sourceFilter: {
        dialect: 'kintone',
        expression: trimmed,
        evaluable: false,
        unsupportedReason: tokenized.detail,
      },
    };
  }

  try {
    const ast = new KintoneFilterParser(tokenized.tokens).parse();
    return {
      ...(ast ? { filter: ast } : {}),
      sourceFilter: {
        dialect: 'kintone',
        expression: trimmed,
        evaluable: true,
      },
    };
  } catch (error) {
    return {
      sourceFilter: {
        dialect: 'kintone',
        expression: trimmed,
        evaluable: false,
        unsupportedReason: error instanceof Error ? error.message : String(error),
      },
    };
  }
};

export const parseKintoneSortToRelationSort = (
  sortStr: string | null | undefined
): RelationSortClause[] => {
  const trimmed = sortStr?.trim() ?? '';
  if (!trimmed) return [];

  const clauses: RelationSortClause[] = [];
  for (const part of trimmed.split(',')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const fieldCode = tokens[0]!;
    const dirRaw = tokens[1]?.toLowerCase();
    const direction: 'asc' | 'desc' = dirRaw === 'asc' ? 'asc' : 'desc';
    clauses.push({ fieldCode, direction });
  }
  return clauses;
};
