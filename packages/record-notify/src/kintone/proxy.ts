const DEFAULT_PROXY_SAVE_TIMEOUT_MS = 30_000;

type KintoneProxyGlobal = {
  plugin?: {
    app?: {
      getProxyConfig?: (url: string, method: string) => { headers?: Record<string, string> } | null;
      setProxyConfig?: (
        url: string,
        method: string,
        headers: Record<string, string>,
        data: Record<string, string>,
        callback: () => void
      ) => void;
    };
  };
};

const getKintoneProxyApi = (): KintoneProxyGlobal['plugin'] | undefined =>
  (globalThis as unknown as { kintone?: KintoneProxyGlobal }).kintone?.plugin;

/** プロキシ設定に認証ヘッダーが登録済みかどうか */
export const isProxyTokenRegistered = (url: string, method = 'POST'): boolean => {
  try {
    const existing = getKintoneProxyApi()?.app?.getProxyConfig?.(url, method);
    return Boolean(existing && Object.keys(existing.headers ?? {}).length > 0);
  } catch {
    return false;
  }
};

/** プロキシ設定に認証ヘッダーを登録する（タイムアウト付き） */
export const registerProxyToken = (
  url: string,
  headers: Record<string, string>,
  options?: { method?: string; timeoutMs?: number }
): Promise<void> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const method = options?.method ?? 'POST';
    const timeoutMs = options?.timeoutMs ?? DEFAULT_PROXY_SAVE_TIMEOUT_MS;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('timeout'));
      }
    }, timeoutMs);
    try {
      const setProxyConfig = getKintoneProxyApi()?.app?.setProxyConfig;
      if (typeof setProxyConfig !== 'function') {
        throw new Error('kintone.plugin.app.setProxyConfig is unavailable');
      }
      setProxyConfig(url, method, headers, {}, () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      });
    } catch (error) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    }
  });
