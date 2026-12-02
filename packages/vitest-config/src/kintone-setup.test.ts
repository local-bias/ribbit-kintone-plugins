import { describe, expect, it, vi } from 'vitest';
import './kintone-setup.js';

describe.sequential('kintone-setup', () => {
  let firstTestRan = false;

  it('TZ・location・kintone・localStorage のベースラインスタブを提供し、ExperimentalWarning を出さない', () => {
    const warnings: Error[] = [];
    const onWarning = (warning: Error) => {
      warnings.push(warning);
    };
    process.on('warning', onWarning);
    try {
      expect(process.env.TZ).toBe('Asia/Tokyo');
      expect(globalThis.location.origin).toBe('https://example.cybozu.com');

      const kintoneObj = (
        globalThis as unknown as {
          kintone?: {
            $PLUGIN_ID: string;
            plugin: { app: { proxy: (...args: unknown[]) => unknown } };
          };
        }
      ).kintone;
      expect(kintoneObj?.$PLUGIN_ID).toBe('test-plugin-id');
      kintoneObj?.plugin.app.proxy('https://example.com', 'GET', {}, {});

      localStorage.setItem('leak-check', 'persisted');
      expect(localStorage.getItem('leak-check')).toBe('persisted');
      expect(warnings.filter((w) => w.name === 'ExperimentalWarning')).toEqual([]);
      firstTestRan = true;
    } finally {
      process.off('warning', onWarning);
    }
  });

  it('前のテストで保存した localStorage や proxy モック呼び出しが次のテストへ漏れない', () => {
    expect(firstTestRan).toBe(true);
    expect(localStorage.getItem('leak-check')).toBeNull();
    expect(localStorage.length).toBe(0);

    const proxy = (
      globalThis as unknown as {
        kintone: { plugin: { app: { proxy: { mock: { calls: unknown[] } } } } };
      }
    ).kintone.plugin.app.proxy;
    expect(proxy.mock.calls).toHaveLength(0);
  });

  it('clear() が例外を投げる localStorage モックが差し込まれていても afterEach が失敗しない', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {
        throw new Error('storage read-only');
      },
      key: () => null,
      length: 0,
    });
    expect(() => localStorage.clear()).toThrow('storage read-only');
  });

  it('例外送出モックの直後でも後続テストが正常に実行でき、元のスタブを復元できる', () => {
    vi.unstubAllGlobals();
    localStorage.setItem('after-error', 'ok');
    expect(localStorage.getItem('after-error')).toBe('ok');
  });
});
