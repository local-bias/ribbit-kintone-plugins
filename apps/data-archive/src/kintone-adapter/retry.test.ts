import { describe, expect, it } from 'vitest';
import { buildKintoneApiPath } from './api-client';
import { parseRetryAfterMs, RetryableHttpError, withRetry } from './retry';

describe('kintone-adapter retry & path utilities', () => {
  it('通常スペースとゲストスペースの REST API パスを正しく構築する', () => {
    expect(buildKintoneApiPath('records/cursor', null)).toBe('/k/v1/records/cursor.json');
    expect(buildKintoneApiPath('/file', '42')).toBe('/k/guest/42/v1/file.json');
  });

  it('429/5xx の一時エラーは指数バックオフで再試行して成功する', async () => {
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts++;
        if (attempts < 3) {
          throw new RetryableHttpError('Too Many Requests', 429, 1);
        }
        return 'ok';
      },
      { maxRetries: 3, baseDelayMs: 1 }
    );
    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('403 などの非リトライエラーは即座に失敗する', async () => {
    let attempts = 0;
    await expect(
      withRetry(
        async () => {
          attempts++;
          throw new Error('403 Forbidden');
        },
        { maxRetries: 3, baseDelayMs: 1 }
      )
    ).rejects.toThrow('403 Forbidden');
    expect(attempts).toBe(1);
  });

  it('AbortSignal が中断済みなら再試行せず AbortError を投げる', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      withRetry(async () => 'never', { signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('Retry-After 秒数をミリ秒へ安全に変換する', () => {
    expect(parseRetryAfterMs('2')).toBe(2000);
    expect(parseRetryAfterMs('999')).toBe(60_000);
    expect(parseRetryAfterMs(null)).toBeNull();
  });
});
