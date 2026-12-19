import { APICallError, NoContentGeneratedError, RetryError } from 'ai';
import { KintoneAiError } from './kintone-settings';
import { ProxyFetchError } from './proxy-fetch';

export type AiErrorKind =
  | KintoneAiError['kind']
  | 'auth'
  | 'rate-limit'
  | 'timeout'
  | 'network'
  | 'aborted'
  | 'not-found'
  | 'bad-request'
  | 'vision-unsupported'
  | 'pdf-unsupported'
  | 'context-length'
  | 'server'
  | 'blocked-request'
  | 'empty-response'
  | 'invalid-json'
  | 'file-too-large'
  | 'unknown';

export type AiError = {
  kind: AiErrorKind;
  retryable: boolean;
  detail: string;
};

const MAX_DETAIL_LENGTH = 200;

const shorten = (value: string): string =>
  value.length > MAX_DETAIL_LENGTH ? `${value.slice(0, MAX_DETAIL_LENGTH)}…` : value;

const fromStatus = (status: number | undefined): Pick<AiError, 'kind' | 'retryable'> => {
  if (status === 401 || status === 403) return { kind: 'auth', retryable: false };
  if (status === 404) return { kind: 'not-found', retryable: false };
  if (status === 408) return { kind: 'timeout', retryable: true };
  if (status === 413) return { kind: 'file-too-large', retryable: false };
  if (status === 429) return { kind: 'rate-limit', retryable: true };
  if (status !== undefined && status >= 500) return { kind: 'server', retryable: true };
  if (status !== undefined && status >= 400) return { kind: 'bad-request', retryable: false };
  return { kind: 'unknown', retryable: false };
};

const VISION_UNSUPPORTED =
  /image.*(not|un)\s*support|vision.*(not|un)\s*support|does not support (image|vision|multimodal)|invalid.*image_url/i;
const PDF_UNSUPPORTED =
  /pdf.*(not|un)\s*support|application\/pdf.*(not|un)\s*support|unsupported.*media.*type.*pdf|does not support.*pdf/i;
const CONTEXT_LENGTH =
  /context.?(length|window)|maximum context|too many tokens|prompt is too long|input is too long|token limit/i;

const fromApiCallError = (error: APICallError): AiError => {
  const status = error.statusCode;
  const message = error.message;
  if (status === 401 || status === 403) {
    return { kind: 'auth', retryable: false, detail: '' };
  }
  if ((status === 400 || status === 415 || status === 422) && PDF_UNSUPPORTED.test(message)) {
    return { kind: 'pdf-unsupported', retryable: false, detail: shorten(message) };
  }
  if ((status === 400 || status === 404 || status === 422) && VISION_UNSUPPORTED.test(message)) {
    return { kind: 'vision-unsupported', retryable: false, detail: shorten(message) };
  }
  if ((status === 400 || status === 413) && CONTEXT_LENGTH.test(message)) {
    return { kind: 'context-length', retryable: false, detail: '' };
  }
  return { ...fromStatus(status), detail: shorten(message) };
};

const isAbort = (error: unknown): boolean =>
  (error instanceof Error || error instanceof DOMException) && error.name === 'AbortError';

export const classifyAiError = (error: unknown): AiError => {
  if (error instanceof KintoneAiError) {
    return {
      kind: error.kind,
      retryable:
        error.kind !== 'kintone-unavailable' &&
        error.kind !== 'kintone-vision-unsupported' &&
        error.kind !== 'context-length',
      detail: '',
    };
  }
  if (RetryError.isInstance(error)) {
    return classifyAiError(error.lastError);
  }
  if (isAbort(error)) {
    return { kind: 'aborted', retryable: true, detail: '' };
  }
  if (error instanceof ProxyFetchError) {
    switch (error.kind) {
      case 'timeout':
        return { kind: 'timeout', retryable: true, detail: '' };
      case 'network':
        return { kind: 'network', retryable: true, detail: '' };
      case 'invalid-response':
        return { kind: 'empty-response', retryable: true, detail: '' };
      case 'blocked':
      case 'redirect':
        return { kind: 'blocked-request', retryable: false, detail: error.kind };
    }
  }
  if (APICallError.isInstance(error)) {
    if (error.cause instanceof ProxyFetchError || isAbort(error.cause)) {
      return classifyAiError(error.cause);
    }
    return fromApiCallError(error);
  }
  if (NoContentGeneratedError.isInstance(error)) {
    return { kind: 'empty-response', retryable: true, detail: '' };
  }
  return {
    kind: 'unknown',
    retryable: false,
    detail: shorten(error instanceof Error ? error.message : String(error)),
  };
};
