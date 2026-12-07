export type RetryOptions = {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  isRetryable?: (error: unknown) => boolean;
};

export class RetryableHttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | null;

  constructor(message: string, status: number, retryAfterMs: number | null = null) {
    super(message);
    this.name = 'RetryableHttpError';
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export const parseRetryAfterMs = (headerValue: string | null): number | null => {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 60_000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.min(dateMs - Date.now(), 60_000));
  }
  return null;
};

export const defaultIsRetryableError = (error: unknown): boolean => {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return false;
  }
  if (error instanceof RetryableHttpError) {
    return error.status === 429 || (error.status >= 500 && error.status < 600);
  }
  if (error && typeof error === 'object') {
    const record = error as { status?: unknown; code?: unknown };
    if (typeof record.status === 'number') {
      return record.status === 429 || (record.status >= 500 && record.status < 600);
    }
    if (record.code === 'GAIA_TM01' || record.code === 'CB_TO01') {
      return true;
    }
  }
  return false;
};

const sleepWithAbort = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/**
 * 429・5xx・一時障害に対して上限付き指数バックオフ＋ジッターで再試行する。
 */
export const withRetry = async <T>(
  task: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> => {
  const maxRetries = options.maxRetries ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 15_000;
  const isRetryable = options.isRetryable ?? defaultIsRetryableError;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      return await task(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries || !isRetryable(error)) {
        throw error;
      }

      const retryAfterMs =
        error instanceof RetryableHttpError && error.retryAfterMs !== null
          ? error.retryAfterMs
          : null;
      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const jitter = Math.floor(Math.random() * Math.min(250, expDelay * 0.25));
      const delayMs = retryAfterMs ?? expDelay + jitter;

      await sleepWithAbort(delayMs, options.signal);
    }
  }

  throw lastError;
};
