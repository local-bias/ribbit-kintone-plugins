/**
 * kintone REST API などのエラーオブジェクトからエラーコード（例: `GAIA_RE01`, `CB_NO02`）を抽出します。
 */
export function getKintoneErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && code.length > 0 ? code : undefined;
}

export type ExtractKintoneErrorMessageOptions = {
  /** メッセージを抽出できない場合のフォールバック文字列（既定: `''`） */
  fallback?: string;
  /** `code` が存在する場合にメッセージへ付与する形式 */
  codeFormat?: 'none' | 'prefix' | 'bracket-prefix' | 'suffix-parens';
  /** `errors` 配下のフィールドエラーを含めるかどうか（既定: `true`） */
  includeFieldErrors?: boolean;
  /** `errors` が存在する場合に `message` より優先して返すか（既定: `false`） */
  preferFieldErrors?: boolean;
  /** `message` 等が取得できない場合に `code` を返すか（既定: `true`） */
  fallbackToCode?: boolean;
  /** 数値・真偽値などのプリミティブを文字列化して返すか（既定: `true`） */
  stringifyPrimitives?: boolean;
};

function formatFieldErrorDetails(errors: Record<string, unknown>): string[] {
  const details: string[] = [];
  for (const [key, value] of Object.entries(errors)) {
    if (!value) {
      continue;
    }
    const displayKey = key.replace(/^record\./, '').replace(/\.value$/, '');
    if (typeof value === 'string') {
      details.push(`${displayKey}: ${value}`);
    } else if (typeof value === 'object' && 'messages' in value && Array.isArray(value.messages)) {
      const msgs = value.messages.filter((m): m is string => typeof m === 'string');
      if (msgs.length > 0) {
        details.push(`${displayKey}: ${msgs.join(', ')}`);
      }
    } else if (typeof value !== 'object') {
      details.push(`${displayKey}: ${String(value)}`);
    } else {
      details.push(displayKey);
    }
  }
  return details;
}

function applyCodeFormat(
  message: string,
  code: string | undefined,
  format: ExtractKintoneErrorMessageOptions['codeFormat']
): string {
  if (!code || !format || format === 'none') {
    return message;
  }
  if (!message) {
    return code;
  }
  switch (format) {
    case 'prefix':
      return `${code}: ${message}`;
    case 'bracket-prefix':
      return `[${code}] ${message}`;
    case 'suffix-parens':
      return `${message} (${code})`;
  }
}

function extractKintoneErrorMessageInternal(
  error: unknown,
  options: ExtractKintoneErrorMessageOptions | undefined,
  visited: WeakSet<object>
): string {
  const {
    fallback = '',
    codeFormat = 'none',
    includeFieldErrors = true,
    preferFieldErrors = false,
    fallbackToCode = true,
    stringifyPrimitives = true,
  } = options ?? {};

  if (error === null || error === undefined) {
    return fallback;
  }
  if (typeof error === 'string') {
    return error || fallback;
  }
  if (typeof error !== 'object') {
    return stringifyPrimitives ? String(error) : fallback;
  }

  if (visited.has(error)) {
    return fallback;
  }
  visited.add(error);

  const isErrorInstance = error instanceof Error;
  const record = error as Record<string, unknown>;
  const code = getKintoneErrorCode(error);

  // bulkRequest 等の { results: [...] } 形式
  if ('results' in record && Array.isArray(record.results)) {
    const failed = record.results.find(
      (item): item is Record<string, unknown> =>
        item !== null &&
        typeof item === 'object' &&
        'message' in item &&
        typeof (item as { message?: unknown }).message === 'string' &&
        (item as { message: string }).message.length > 0
    );
    if (failed) {
      return applyCodeFormat(failed.message as string, getKintoneErrorCode(failed), codeFormat);
    }
  }

  const fieldErrorDetails =
    includeFieldErrors &&
    'errors' in record &&
    record.errors !== null &&
    typeof record.errors === 'object'
      ? formatFieldErrorDetails(record.errors as Record<string, unknown>)
      : [];

  if (preferFieldErrors && fieldErrorDetails.length > 0) {
    return applyCodeFormat(fieldErrorDetails.join(', '), code, codeFormat);
  }

  const message = isErrorInstance
    ? error.message
    : typeof record.message === 'string'
      ? record.message
      : '';

  if (message.length > 0) {
    const base =
      fieldErrorDetails.length > 0 ? `${message} (${fieldErrorDetails.join(', ')})` : message;
    return applyCodeFormat(base, code, codeFormat);
  }

  if (fieldErrorDetails.length > 0) {
    return applyCodeFormat(fieldErrorDetails.join(', '), code, codeFormat);
  }

  if ('error' in record) {
    const nested = extractKintoneErrorMessageInternal(
      record.error,
      { ...options, fallback: '' },
      visited
    );
    if (nested) {
      return nested;
    }
  }

  for (const key of ['msg', 'reason', 'description'] as const) {
    const val = record[key];
    if (typeof val === 'string' && val.length > 0) {
      return applyCodeFormat(val, code, codeFormat);
    }
  }

  if (fallbackToCode && code) {
    return code;
  }

  return fallback;
}

/**
 * `Error`・文字列・kintone REST API の `{ code, message, errors, results }` 形式から
 * ユーザー提示用のエラーメッセージを安全に抽出します。
 *
 * メッセージを取り出せない場合は `options.fallback`（既定: 空文字）を返し、
 * `"[object Object]"` が表示されないようにします。
 */
export function extractKintoneErrorMessage(
  error: unknown,
  options?: ExtractKintoneErrorMessageOptions
): string {
  return extractKintoneErrorMessageInternal(error, options, new WeakSet());
}
