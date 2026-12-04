import { describe, expect, it, vi } from 'vitest';
import {
  createSecretProxyApi,
  SECRET_PROXY_GLOBAL_NAME,
  SECRET_PROXY_READY_EVENT,
} from '@/lib/secret-proxy-api';
import { registerGlobalSecretProxy } from './register';

describe('registerGlobalSecretProxy', () => {
  it('指定オブジェクトに読み取り専用・再定義不可で公開し ready イベントを発火する', () => {
    const api = createSecretProxyApi({
      conditions: [],
      transport: {
        proxy: vi.fn(),
        upload: vi.fn(),
      },
      version: '1.0.0',
    });

    const dispatched: Event[] = [];
    const mockTarget = {
      dispatchEvent: (event: Event) => {
        dispatched.push(event);
        return true;
      },
    } as unknown as Window & typeof globalThis;

    const registered = registerGlobalSecretProxy(api, { target: mockTarget });
    expect(registered).toBe(true);
    expect(mockTarget[SECRET_PROXY_GLOBAL_NAME]).toBe(api);

    const descriptor = Object.getOwnPropertyDescriptor(mockTarget, SECRET_PROXY_GLOBAL_NAME);
    expect(descriptor).toMatchObject({
      writable: false,
      enumerable: true,
      configurable: false,
    });

    // 二重登録は既存を壊さず false を返す
    expect(registerGlobalSecretProxy(api, { target: mockTarget })).toBe(false);

    // ready イベントが 1 回だけ発火している
    expect(dispatched).toHaveLength(1);
    expect(dispatched[0]?.type).toBe(SECRET_PROXY_READY_EVENT);
    expect((dispatched[0] as CustomEvent<{ version: string }>).detail).toEqual({
      version: '1.0.0',
    });
  });
});
