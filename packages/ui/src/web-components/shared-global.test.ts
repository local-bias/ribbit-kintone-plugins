import { afterEach, describe, expect, it, vi } from 'vitest';
import { getShared, resetShared } from './shared-global';

afterEach(() => resetShared('test-store'));

describe('getShared', () => {
  it('同じ名前には同じオブジェクトを返し、init は最初の1回だけ呼ぶ', () => {
    const init = vi.fn(() => ({ n: 0 }));
    const a = getShared('test-store', init);
    const b = getShared('test-store', init);

    expect(a).toBe(b);
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('別のモジュールインスタンス (= 別バンドルのコピー) からも同じものに届く', async () => {
    const mine = getShared('test-store', () => ({ n: 1 }));
    vi.resetModules();
    const other = await import('./shared-global');

    expect(other.getShared('test-store', () => ({ n: 2 }))).toBe(mine);
  });

  it('globalThis の列挙に混ざらない', () => {
    getShared('test-store', () => ({}));
    const key = Symbol.for('@konomi-app/ui:test-store');

    expect(Object.getOwnPropertySymbols(globalThis)).toContain(key);
    expect(Object.getOwnPropertyDescriptor(globalThis, key)?.enumerable).toBe(false);
  });
});
