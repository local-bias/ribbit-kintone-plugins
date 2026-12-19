import type { LanguageModel } from 'ai';
import {
  isKintoneModel,
  KINTONE_AI_VISION_SUPPORTED,
  KINTONE_MAX_TOKENS,
  KintoneAiError,
} from './kintone-settings';
import { AI_REQUEST_TIMEOUT_MS } from './proxy-fetch';

type Model = Extract<LanguageModel, { specificationVersion: 'v4' }>;
type Options = Parameters<Model['doGenerate']>[0];

export type ExtractedFilePart = {
  mediaType: string;
  base64: string;
};

export type ExtractedUserMessage = {
  texts: string[];
  files: ExtractedFilePart[];
};

type KintoneAiMessage = {
  role: 'system' | 'user' | 'assistant';
  content: unknown;
};

type PartialOutputStream =
  | ReadableStream<unknown>
  | (AsyncIterable<unknown> & { getReader?: undefined });

type KintoneAi = {
  generateText: (options: {
    model: string;
    messages: KintoneAiMessage[];
    maxTokens: number;
    output?: object;
  }) => Promise<{ partialOutputStream?: PartialOutputStream; text?: string }>;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

/**
 * AI SDK v4 の user メッセージからテキストと添付ファイル(base64)を抽出する。
 * 将来 `kintone.ai.generateText` がマルチモーダル入力に対応した際にそのまま利用できる。
 */
export const extractUserMessageParts = (
  content: Extract<Options['prompt'][number], { role: 'user' }>['content']
): ExtractedUserMessage => {
  const texts: string[] = [];
  const files: ExtractedFilePart[] = [];
  for (const part of content) {
    if (part.type === 'text') {
      if (part.text.trim() !== '') texts.push(part.text);
    } else if (part.type === 'file' && part.data.type === 'data') {
      if (part.data.data instanceof Uint8Array) {
        files.push({ mediaType: part.mediaType, base64: bytesToBase64(part.data.data) });
      } else if (typeof part.data.data === 'string') {
        files.push({ mediaType: part.mediaType, base64: part.data.data });
      }
    }
  }
  return { texts, files };
};

/**
 * 将来 `kintone.ai.generateText` が画像/ファイル入力に対応した際のメッセージ変換ポイント。
 *
 * 現時点の kintone AI JavaScript API は `content: string` のみ受け付ける。
 * マルチモーダル仕様が公開されたら、この関数を公式の content ブロック形式に合わせて更新し、
 * `kintone-settings.ts` の `KINTONE_AI_VISION_SUPPORTED` を `true` に変更するだけで有効化できる。
 */
const formatKintoneUserMessage = (extracted: ExtractedUserMessage): KintoneAiMessage => {
  if (extracted.files.length === 0) {
    return { role: 'user', content: extracted.texts.join('\n\n') || 'Continue.' };
  }
  // 将来のマルチモーダル仕様確定時にここを公式フォーマットへ差し替える
  return {
    role: 'user',
    content: [
      ...extracted.texts.map((text) => ({ type: 'text', text })),
      ...extracted.files.map((file) => ({
        type: 'file',
        mediaType: file.mediaType,
        data: file.base64,
      })),
    ],
  };
};

const RATE_LIMIT = /\b429\b|rate.?limit|too many requests|throttl/i;
const CONTEXT_LENGTH =
  /context.?(length|window)|maximum context|too many tokens|prompt is too long|input is too long|token limit/i;

const errorText = (error: unknown): string => {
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

const classifyFailure = (error: unknown): KintoneAiError => {
  if (error instanceof KintoneAiError) return error;
  const text = errorText(error);
  if (RATE_LIMIT.test(text)) return new KintoneAiError('rate-limit');
  if (CONTEXT_LENGTH.test(text)) return new KintoneAiError('context-length');
  return new KintoneAiError('kintone-failed');
};

const buildRequest = (model: string, options: Options) => {
  const messages: KintoneAiMessage[] = [];
  const systemParts: string[] = [];

  for (const message of options.prompt) {
    if (message.role === 'system') {
      if (message.content.trim() !== '') systemParts.push(message.content);
      continue;
    }
    if (message.role === 'user') {
      messages.push(formatKintoneUserMessage(extractUserMessageParts(message.content)));
      continue;
    }
    if (message.role === 'assistant') {
      const text = message.content
        .filter((part) => part.type === 'text')
        .map((part) => part.text)
        .join('\n');
      if (text.trim() !== '') {
        messages.push({ role: 'assistant', content: text });
      }
    }
  }

  if (systemParts.length > 0) {
    messages.unshift({ role: 'system', content: systemParts.join('\n\n') });
  }

  const requestedMaxTokens =
    typeof options.maxOutputTokens === 'number' && Number.isFinite(options.maxOutputTokens)
      ? options.maxOutputTokens
      : KINTONE_MAX_TOKENS;
  const maxTokens = Math.max(1, Math.min(Math.trunc(requestedMaxTokens), KINTONE_MAX_TOKENS));

  const jsonSchema =
    options.responseFormat?.type === 'json' && options.responseFormat.schema
      ? options.responseFormat.schema
      : undefined;

  return {
    model,
    messages,
    maxTokens,
    ...(jsonSchema ? { output: jsonSchema } : {}),
  };
};

const generate = async (
  request: ReturnType<typeof buildRequest>,
  signal?: AbortSignal
): Promise<string> => {
  const ai = (globalThis.kintone as { ai?: KintoneAi } | undefined)?.ai;
  if (typeof ai?.generateText !== 'function') throw new KintoneAiError('kintone-unavailable');
  signal?.throwIfAborted();

  let reader: ReadableStreamDefaultReader<unknown> | undefined;
  let iterator: AsyncIterator<unknown> | undefined;
  let cancelled = false;
  let cleanup: (() => void) | undefined;

  const stopped = new Promise<never>((_, reject) => {
    const abort = () => {
      cancelled = true;
      reject(new DOMException('Aborted', 'AbortError'));
      void reader?.cancel().catch(() => {});
      void iterator?.return?.().catch(() => {});
    };
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, AI_REQUEST_TIMEOUT_MS);
    cleanup = () => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    };
  });

  const read = async (): Promise<string> => {
    const response = await ai.generateText(request);
    if (typeof response?.text === 'string') {
      return response.text;
    }
    const partialOutputStream = response?.partialOutputStream;
    if (!partialOutputStream) {
      if (cancelled) return '';
      throw new KintoneAiError('kintone-failed');
    }
    let last: unknown;
    if (typeof partialOutputStream.getReader === 'function') {
      reader = partialOutputStream.getReader();
      try {
        if (cancelled) {
          await reader.cancel();
          return '';
        }
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value !== undefined) last = value;
        }
      } finally {
        reader.releaseLock();
      }
    } else if (Symbol.asyncIterator in partialOutputStream) {
      iterator = partialOutputStream[Symbol.asyncIterator]();
      try {
        if (cancelled) {
          await iterator.return?.();
          return '';
        }
        while (true) {
          const { value, done } = await iterator.next();
          if (done) break;
          if (value !== undefined) last = value;
        }
      } finally {
        if (cancelled) await iterator.return?.().catch(() => {});
      }
    } else {
      if (cancelled) return '';
      throw new KintoneAiError('kintone-failed');
    }

    if (typeof last === 'string') return last;
    if (last !== undefined) return JSON.stringify(last);
    throw new KintoneAiError('kintone-output');
  };

  const readPromise = read();
  readPromise.catch(() => {});

  try {
    return await Promise.race([readPromise, stopped]);
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (cancelled) throw new KintoneAiError('timeout');
    throw classifyFailure(error);
  } finally {
    cleanup?.();
  }
};

export const createKintoneModel = (modelId: string): Model => ({
  specificationVersion: 'v4',
  provider: 'kintone',
  modelId,
  supportedUrls: {},
  async doGenerate(options) {
    if (!KINTONE_AI_VISION_SUPPORTED) {
      throw new KintoneAiError('kintone-vision-unsupported');
    }
    if (!isKintoneModel(modelId)) {
      throw new KintoneAiError('kintone-unavailable');
    }
    const request = buildRequest(modelId, options);
    const text = await generate(request, options.abortSignal);
    options.abortSignal?.throwIfAborted();

    return {
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: {
          total: undefined,
          noCache: undefined,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: undefined, text: undefined, reasoning: undefined },
      },
      warnings: [],
    };
  },
  async doStream() {
    throw new Error('Use generateText() for kintone AI');
  },
});
