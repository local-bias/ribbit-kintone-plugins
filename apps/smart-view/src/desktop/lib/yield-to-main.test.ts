import { afterEach, describe, expect, test, vi } from 'vitest';
import { yieldToMain } from './yield-to-main';

/** マイクロタスクを何度か進める */
const flushMicrotasks = async () => {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
  }
};

describe('yieldToMain', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('マイクロタスクではなく、後のタスクで再開する', async () => {
    let resumed = false;
    const yielded = yieldToMain().then(() => {
      resumed = true;
    });

    await flushMicrotasks();
    expect(resumed).toBe(false);

    await yielded;
    expect(resumed).toBe(true);
  });

  test('MessageChannel を使える環境では、setTimeout を使わない', async () => {
    // 非表示のタブでは setTimeout が間引かれ、変換が大きく遅れるため
    const RealMessageChannel = MessageChannel;
    let created = 0;
    vi.stubGlobal(
      'MessageChannel',
      class extends RealMessageChannel {
        constructor() {
          super();
          created++;
        }
      }
    );
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

    await yieldToMain();

    expect(created).toBe(1);
    expect(setTimeoutSpy).not.toHaveBeenCalled();
    setTimeoutSpy.mockRestore();
  });

  test('MessageChannel を使えない環境では setTimeout で再開する', async () => {
    vi.stubGlobal('MessageChannel', undefined);
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

    await yieldToMain();

    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 0);
    setTimeoutSpy.mockRestore();
  });
});
