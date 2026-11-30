import type { FormFieldMeta, FormInputType, FormSelectOption } from './types';

// ─── Internal Zod type representations (duck-typed, v3 + v4) ─
//
// Zod v3: _def.typeName = 'ZodString' | 'ZodNumber' | ...
// Zod v4: _def.type     = 'string'    | 'number'    | ...

interface ZodDef {
  // v3 discriminant
  typeName?: string;
  // v4 discriminant
  type?: string;
  // shared
  checks?: any[];
  innerType?: ZodFieldLike;
  // ZodDefault: v3 = function, v4 = raw value
  defaultValue?: unknown;
  // ZodObject: v3 = function, v4 = plain object
  shape?: (() => Record<string, ZodFieldLike>) | Record<string, ZodFieldLike>;
  // ZodEnum v3: array of strings; ZodNativeEnum v3: enum object
  values?: readonly string[] | Record<string, string | number>;
  // ZodEnum v4: object { key: value }
  entries?: Record<string, string | number>;
  // ZodEffects v3: inner schema
  schema?: ZodFieldLike;
  // ZodPipe (v4 .transform()/z.preprocess()) / ZodPipeline (v3 .pipe()): the two sides
  in?: ZodFieldLike;
  out?: ZodFieldLike;
  [key: string]: unknown;
}

interface ZodFieldLike {
  _def: ZodDef;
  description?: string;
  // v4 ZodString instance properties
  minLength?: number | null;
  maxLength?: number | null;
  format?: string | null;
  // v4 ZodNumber instance properties
  minValue?: number | null;
  maxValue?: number | null;
  // v4 ZodEnum instance property
  options?: readonly (string | number)[];
}

// ─── Type name helpers ───────────────────────────────────────

/**
 * Normalize v4 short names ('string', 'number', ...) to the
 * v3 ZodXxx style so the rest of the code can use a single switch.
 */
function resolveTypeName(field: ZodFieldLike): string {
  const raw = (field._def.typeName ?? field._def.type) as string | undefined;
  if (!raw) return '';
  const v4Map: Record<string, string> = {
    string: 'ZodString',
    number: 'ZodNumber',
    boolean: 'ZodBoolean',
    enum: 'ZodEnum',
    date: 'ZodDate',
    optional: 'ZodOptional',
    nullable: 'ZodNullable',
    default: 'ZodDefault',
    object: 'ZodObject',
    pipe: 'ZodPipe',
  };
  return v4Map[raw] ?? raw;
}

// ─── Unwrap wrappers ─────────────────────────────────────────

// Field types the switch in extractFieldMeta() actually understands. Used to
// pick the renderable side of a ZodPipe/ZodPipeline (see below).
const KNOWN_FIELD_TYPES = new Set([
  'ZodString',
  'ZodNumber',
  'ZodBoolean',
  'ZodEnum',
  'ZodNativeEnum',
  'ZodDate',
]);

/** Whether peeling Optional/Nullable/Default/Effects/Pipe wrappers eventually reaches a known field type. */
function resolvesToKnownField(field: ZodFieldLike | undefined, depth = 0): boolean {
  if (!field || depth > 10) return false;
  const t = resolveTypeName(field);
  if (KNOWN_FIELD_TYPES.has(t)) return true;
  if (t === 'ZodOptional' || t === 'ZodNullable' || t === 'ZodDefault') {
    return resolvesToKnownField(field._def.innerType, depth + 1);
  }
  if (t === 'ZodEffects') {
    return resolvesToKnownField(field._def.schema, depth + 1);
  }
  if (t === 'ZodPipe' || t === 'ZodPipeline') {
    return (
      resolvesToKnownField(field._def.in, depth + 1) ||
      resolvesToKnownField(field._def.out, depth + 1)
    );
  }
  return false;
}

interface UnwrapResult {
  inner: ZodFieldLike;
  required: boolean;
  defaultValue: unknown;
  description: string;
}

function unwrapType(zodType: ZodFieldLike): UnwrapResult {
  let inner = zodType;
  let required = true;
  let defaultValue: unknown = undefined;
  let description = zodType.description ?? '';

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const typeName = resolveTypeName(inner);

    if (typeName === 'ZodOptional' || typeName === 'ZodNullable') {
      required = false;
      inner = inner._def.innerType!;
    } else if (typeName === 'ZodDefault') {
      const raw = inner._def.defaultValue;
      // v3: defaultValue is a function  () => T
      // v4: defaultValue is the raw value directly
      defaultValue = typeof raw === 'function' ? raw() : raw;
      inner = inner._def.innerType!;
    } else if (typeName === 'ZodEffects') {
      // v3 only: .refine() / .transform() wraps in ZodEffects
      inner = inner._def.schema!;
    } else if (typeName === 'ZodPipe' || typeName === 'ZodPipeline') {
      // v4 .transform(): `in` is the original (renderable) schema, `out` is the transform.
      // v4 z.preprocess() / v3 .pipe(): `in` is the preprocessor, `out` is the target schema.
      // Prefer whichever side eventually resolves to a field type we understand.
      const inSide = inner._def.in;
      const outSide = inner._def.out;
      if (resolvesToKnownField(inSide)) {
        inner = inSide!;
      } else if (outSide) {
        inner = outSide;
      } else {
        break;
      }
    } else {
      break;
    }

    // Pick up description from inner type if not already set
    if (!description && inner.description) {
      description = inner.description;
    }
  }

  return { inner, required, defaultValue, description };
}

// ─── Field extraction ────────────────────────────────────────

/**
 * TypeScript の enum オブジェクトから、数値 enum のリバースマッピング (`"0": "Draft"`) を除いた
 * `{ label, value }` の配列を取り出す。
 */
function extractEnumEntries(obj: Record<string, string | number>): FormSelectOption[] {
  return Object.entries(obj)
    .filter(([, value]) => typeof obj[value as string] !== 'number')
    .map(([label, value]) => ({ label, value }));
}

function extractFieldMeta(key: string, zodType: ZodFieldLike): FormFieldMeta | null {
  const { inner, required, defaultValue, description } = unwrapType(zodType);
  const typeName = resolveTypeName(inner);

  let inputType: FormInputType;
  let options: string[] = [];
  let optionEntries: FormSelectOption[] | undefined;
  let min: number | undefined;
  let max: number | undefined;
  let minLength: number | undefined;
  let maxLength: number | undefined;

  switch (typeName) {
    case 'ZodString': {
      inputType = 'text';

      // v4: format / minLength / maxLength are direct instance properties
      if (inner.format === 'email') inputType = 'email';
      else if (inner.format === 'url') inputType = 'url';
      if (inner.minLength != null) minLength = inner.minLength;
      if (inner.maxLength != null) maxLength = inner.maxLength;

      // v3 fallback: parse _def.checks array
      const checks = inner._def.checks ?? [];
      for (const check of checks) {
        const kind: string | undefined = check.kind ?? check.def?.check;
        const fmt: string | undefined = check.format ?? check.def?.format;
        if (!fmt && kind === 'email') inputType = 'email';
        else if (!fmt && kind === 'url') inputType = 'url';
        else if (fmt === 'email' && inputType === 'text') inputType = 'email';
        else if (fmt === 'url' && inputType === 'text') inputType = 'url';
        if (kind === 'min' && check.value != null && minLength == null) minLength = check.value;
        if (kind === 'max' && check.value != null && maxLength == null) maxLength = check.value;
      }
      break;
    }

    case 'ZodNumber': {
      inputType = 'number';

      // v4: minValue / maxValue are direct instance properties
      if (inner.minValue != null) min = inner.minValue;
      if (inner.maxValue != null) max = inner.maxValue;

      // v3 fallback
      if (min == null || max == null) {
        const checks = inner._def.checks ?? [];
        for (const check of checks) {
          if (check.kind === 'min' && check.value != null && min == null) min = check.value;
          if (check.kind === 'max' && check.value != null && max == null) max = check.value;
        }
      }
      break;
    }

    case 'ZodBoolean':
      inputType = 'checkbox';
      break;

    case 'ZodEnum': {
      inputType = 'select';
      if (inner._def.entries) {
        // v4: _def.entries は z.enum(['a', 'b']) なら { a: 'a', b: 'b' }、
        // z.enum(NumericEnum) ならリバースマッピング付きの enum オブジェクトになる。
        // options には旧版要素クラスとの互換性および文字列 enum の表示維持のため実値文字列を入れ、
        // 数値 enum を含むときだけラベルと型付き実値の組を optionEntries に載せる。
        const entries = extractEnumEntries(inner._def.entries);
        options = entries.map((e) => String(e.value));
        if (entries.some((e) => typeof e.value === 'number')) {
          optionEntries = entries.map((e) => ({
            label: typeof e.value === 'number' ? e.label : String(e.value),
            value: e.value,
          }));
        }
      } else if (inner.options?.length) {
        // v4 fallback: .options 配列
        options = inner.options.map(String);
        if (inner.options.some((v) => typeof v === 'number')) {
          optionEntries = inner.options.map((v) => ({ label: String(v), value: v }));
        }
      } else if (Array.isArray(inner._def.values) && inner._def.values.length) {
        // v3: _def.values is a readonly string array
        options = [...inner._def.values];
      }
      break;
    }

    case 'ZodNativeEnum': {
      inputType = 'select';
      const enumValues = inner._def.values as Record<string, string | number> | undefined;
      if (enumValues && !Array.isArray(enumValues)) {
        const entries = extractEnumEntries(enumValues);
        options = entries.map((e) => String(e.value));
        if (entries.some((e) => typeof e.value === 'number')) {
          optionEntries = entries.map((e) => ({
            label: typeof e.value === 'number' ? e.label : String(e.value),
            value: e.value,
          }));
        }
      }
      break;
    }

    case 'ZodDate':
      inputType = 'date';
      break;

    default:
      return null;
  }

  const label = description || key;

  return {
    key,
    inputType,
    label,
    description: description && description !== label ? description : '',
    required,
    options,
    ...(optionEntries ? { optionEntries } : {}),
    placeholder: '',
    min,
    max,
    minLength,
    maxLength,
    defaultValue,
  };
}

// ─── Public API ──────────────────────────────────────────────

/**
 * オブジェクトスキーマに到達するまで `.refine()` (v3 ZodEffects) / `.transform()` (v4 ZodPipe)
 * などのラッパーを剥がす。
 */
function unwrapObjectSchema(schema: ZodFieldLike | undefined, depth = 0): ZodFieldLike | null {
  if (!schema?._def || depth > 10) return null;
  if (schema._def.shape) return schema;
  const typeName = resolveTypeName(schema);
  if (typeName === 'ZodEffects') {
    return unwrapObjectSchema(schema._def.schema, depth + 1);
  }
  if (typeName === 'ZodPipe' || typeName === 'ZodPipeline') {
    return (
      unwrapObjectSchema(schema._def.in, depth + 1) ??
      unwrapObjectSchema(schema._def.out, depth + 1)
    );
  }
  if (typeName === 'ZodOptional' || typeName === 'ZodNullable' || typeName === 'ZodDefault') {
    return unwrapObjectSchema(schema._def.innerType, depth + 1);
  }
  return null;
}

export function extractFormFields(schema: {
  _def: {
    shape?: (() => Record<string, ZodFieldLike>) | Record<string, ZodFieldLike>;
    [key: string]: unknown;
  };
}): FormFieldMeta[] {
  const objectSchema = unwrapObjectSchema(schema as ZodFieldLike);
  const shapeDef = objectSchema?._def.shape;
  if (!shapeDef) return [];

  // v3: shape is a lazy function; v4: shape is a plain object
  const shape = typeof shapeDef === 'function' ? shapeDef() : shapeDef;
  if (!shape) return [];

  const fields: FormFieldMeta[] = [];
  for (const [key, zodType] of Object.entries(shape)) {
    const meta = extractFieldMeta(key, zodType as ZodFieldLike);
    if (meta) fields.push(meta);
  }
  return fields;
}
