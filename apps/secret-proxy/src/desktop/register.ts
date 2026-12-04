import {
  type RibbitSecretProxyApi,
  SECRET_PROXY_GLOBAL_NAME,
  SECRET_PROXY_READY_EVENT,
} from '@/lib/secret-proxy-api';

declare global {
  interface Window {
    readonly ribbitSecretProxy?: RibbitSecretProxyApi;
  }
}

export interface RegisterGlobalSecretProxyOptions {
  target?: Window & typeof globalThis;
}

/**
 * `window.ribbitSecretProxy` を読み取り専用・削除不可で登録し、準備完了イベントを発火する。
 */
export function registerGlobalSecretProxy(
  api: RibbitSecretProxyApi,
  options?: RegisterGlobalSecretProxyOptions
): boolean {
  const target = options?.target ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) {
    return false;
  }

  if (Object.hasOwn(target, SECRET_PROXY_GLOBAL_NAME)) {
    return false;
  }

  Object.defineProperty(target, SECRET_PROXY_GLOBAL_NAME, {
    value: api,
    writable: false,
    enumerable: true,
    configurable: false,
  });

  if (typeof target.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    target.dispatchEvent(
      new CustomEvent(SECRET_PROXY_READY_EVENT, {
        detail: Object.freeze({ version: api.version }),
      })
    );
  }

  return true;
}
