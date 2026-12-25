import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  classifyKintoneAiFailureKind,
  isKintoneModel,
  KINTONE_MODELS,
  runKintoneGenerateText,
} from './kintone-ai';

class TestKintoneError extends Error {
  constructor(readonly kind: string) {
    super(kind);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('kintone-ai', () => {
  test('モデル検証とエラー分類を行う', () => {
    expect(isKintoneModel(KINTONE_MODELS[0])).toBe(true);
    expect(isKintoneModel('unknown-model')).toBe(false);
    expect(classifyKintoneAiFailureKind(new Error('429 Too Many Requests'))).toBe('rate-limit');
    expect(classifyKintoneAiFailureKind(new Error('prompt is too long'))).toBe('context-length');
    expect(classifyKintoneAiFailureKind(new Error('something else'))).toBe('kintone-failed');
  });

  test('ReadableStream と AsyncIterable から最終値を読み取る', async () => {
    vi.stubGlobal('kintone', {
      ai: {
        generateText: async () => ({
          partialOutputStream: new ReadableStream({
            start(controller) {
              controller.enqueue({ step: 1 });
              controller.enqueue({ step: 2 });
              controller.close();
            },
          }),
        }),
      },
    });
    const out1 = await runKintoneGenerateText({
      request: {},
      onError: (kind) => new TestKintoneError(kind),
    });
    expect(out1).toEqual({ step: 2 });

    vi.stubGlobal('kintone', {
      ai: {
        generateText: async () => ({
          partialOutputStream: {
            async *[Symbol.asyncIterator]() {
              yield 'a';
              yield 'final';
            },
          },
        }),
      },
    });
    const out2 = await runKintoneGenerateText({
      request: {},
      onError: (kind) => new TestKintoneError(kind),
    });
    expect(out2).toBe('final');
  });

  test('タイムアウトと AbortSignal を正しく分類する', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('kintone', {
      ai: {
        generateText: async () => await new Promise(() => {}),
      },
    });
    const pending = runKintoneGenerateText({
      request: {},
      timeoutMs: 50,
      onError: (kind) => new TestKintoneError(kind),
    });
    const expectation = expect(pending).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(50);
    await expectation;

    const controller = new AbortController();
    const aborted = runKintoneGenerateText({
      request: {},
      signal: controller.signal,
      timeoutMs: 5000,
      onError: (kind) => new TestKintoneError(kind),
    });
    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: 'AbortError' });
  });
});
