import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from './proxy-fetch';

/**
 * kintone JavaScript AI API（API ラボ: `kintone.ai.generateText`）のモデル一覧と共通ランナー。
 */
export const KINTONE_MODELS = [
  'claude-4-6-sonnet-v1',
  'claude-5-sonnet-v1',
  'claude-5-opus-v1',
  'claude-4-8-opus-v1',
  'claude-4-5-sonnet-v1',
  'claude-4-5-haiku-v1',
] as const;

export const DEFAULT_KINTONE_MODEL = KINTONE_MODELS[0];

export const isKintoneModel = (model: string): boolean => KINTONE_MODELS.some((id) => id === model);

export const KINTONE_MAX_TOKENS = 8192;

export type KintoneAiErrorKind =
  | 'timeout'
  | 'rate-limit'
  | 'context-length'
  | 'kintone-unavailable'
  | 'kintone-failed'
  | 'kintone-output';

export type KintoneAiPartialOutputStream =
  | ReadableStream<unknown>
  | (AsyncIterable<unknown> & { getReader?: undefined });

export type KintoneAiApiLike<TRequest extends object = object> = {
  generateText: (
    options: TRequest
  ) => Promise<{ partialOutputStream?: KintoneAiPartialOutputStream; text?: string }>;
};

const RATE_LIMIT_PATTERN = /\b429\b|rate.?limit|too many requests|throttl/i;
const CONTEXT_LENGTH_PATTERN =
  /context.?(length|window)|maximum context|too many tokens|prompt is too long|input is too long|token limit/i;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const extractErrorText = (error: unknown): string => {
  if (error instanceof Error) {
    const code = 'code' in error && typeof error.code === 'string' ? `${error.code} ` : '';
    return `${code}${error.message}`;
  }
  if (isPlainObject(error)) {
    const parts = [error.code, error.message].filter((v): v is string => typeof v === 'string');
    if (parts.length > 0) return parts.join(' ');
  }
  return String(error);
};

export const classifyKintoneAiFailureKind = (error: unknown): KintoneAiErrorKind => {
  const text = extractErrorText(error);
  if (RATE_LIMIT_PATTERN.test(text)) return 'rate-limit';
  if (CONTEXT_LENGTH_PATTERN.test(text)) return 'context-length';
  return 'kintone-failed';
};

/**
 * `kintone.ai.generateText` をタイムアウト・AbortSignal・ストリーム後処理付きで実行し、
 * 最終出力値（`text` または `partialOutputStream` の最終チャンク）を返す。
 */
export const runKintoneGenerateText = async <TRequest extends object>(params: {
  request: TRequest;
  signal?: AbortSignal;
  timeoutMs?: number;
  allowDirectText?: boolean;
  onError: (kind: KintoneAiErrorKind, cause?: unknown) => Error;
  classifyError?: (error: unknown) => Error;
}): Promise<unknown> => {
  const {
    request,
    signal,
    timeoutMs = DEFAULT_AI_REQUEST_TIMEOUT_MS,
    allowDirectText = false,
  } = params;
  const ai = (globalThis as unknown as { kintone?: { ai?: KintoneAiApiLike<TRequest> } }).kintone
    ?.ai;
  if (typeof ai?.generateText !== 'function') {
    throw params.onError('kintone-unavailable');
  }
  signal?.throwIfAborted();

  let reader: ReadableStreamDefaultReader<unknown> | undefined;
  let iterator: AsyncIterator<unknown> | undefined;
  let iteratorReturned = false;
  let cancelled = false;
  let cleanup: (() => void) | undefined;

  const returnIteratorOnce = () => {
    if (!iterator || iteratorReturned) return;
    iteratorReturned = true;
    return iterator.return?.().catch(() => {});
  };

  const stopped = new Promise<never>((_, reject) => {
    const abort = () => {
      cancelled = true;
      reject(new DOMException('Aborted', 'AbortError'));
      void reader?.cancel().catch(() => {});
      void returnIteratorOnce();
    };
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, timeoutMs);
    cleanup = () => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    };
  });

  const read = async (): Promise<unknown> => {
    const response = await ai.generateText(request);
    if (allowDirectText && typeof response?.text === 'string') {
      return response.text;
    }
    const partialOutputStream = response?.partialOutputStream;
    if (!partialOutputStream) {
      if (cancelled) return undefined;
      throw params.onError('kintone-failed');
    }

    let last: unknown;
    if (typeof partialOutputStream.getReader === 'function') {
      reader = partialOutputStream.getReader();
      try {
        if (cancelled) {
          await reader.cancel();
          return undefined;
        }
        while (true) {
          const { value, done } = await reader.read();
          if (done) return last;
          if (value !== undefined) last = value;
        }
      } finally {
        reader.releaseLock();
      }
    }

    if (Symbol.asyncIterator in partialOutputStream) {
      iterator = partialOutputStream[Symbol.asyncIterator]();
      try {
        if (cancelled) {
          await returnIteratorOnce();
          return undefined;
        }
        while (true) {
          const { value, done } = await iterator.next();
          if (done) return last;
          if (value !== undefined) last = value;
        }
      } finally {
        if (cancelled) await returnIteratorOnce();
      }
    }

    if (cancelled) return undefined;
    throw params.onError('kintone-failed');
  };

  const readPromise = read();
  readPromise.catch(() => {});

  try {
    return await Promise.race([readPromise, stopped]);
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (cancelled) throw params.onError('timeout');
    if (params.classifyError) throw params.classifyError(error);
    throw params.onError(classifyKintoneAiFailureKind(error), error);
  } finally {
    cleanup?.();
  }
};
