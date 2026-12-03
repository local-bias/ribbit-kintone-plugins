import { createKetch, type Ketch } from '@konomi-app/ketch';
import { createPluginKetch } from '@repo/utils';
import { isDev, PLUGIN_ID } from './global';

let cachedDesktopKetch: Ketch | null = null;

/**
 * デスクトップ画面用の ketch クライアントを遅延生成する。
 * `kintone.plugin.app.proxy` はプラグイン設定画面では利用できないため、
 * モジュールトップレベルでは初期化せずデスクトップ実行時のみ生成する。
 */
export const getDesktopKetch = (): Ketch => {
  if (!cachedDesktopKetch) {
    cachedDesktopKetch = createPluginKetch({
      pluginId: PLUGIN_ID,
      isDev,
    });
  }
  return cachedDesktopKetch;
};

/**
 * プラグイン設定画面の接続テスト用 ketch クライアントを生成する。
 * 設定画面でも利用可能な `kintone.proxy` を使用し、秘匿ヘッダーのログ漏洩を防ぐため debug は常に false にする。
 */
export const createConfigTestKetch = (): Ketch => {
  return createKetch({
    debug: false,
  });
};

/**
 * kintone プラグインのプロキシ設定を保存する Promise ラッパー。
 * カスタムプロキシ利用時の認証ヘッダーを秘匿保存するために使用する。
 */
export const saveProxyConfig = (
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  headers: Record<string, string>,
  data: Record<string, string> = {}
): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      kintone.plugin.app.setProxyConfig(url, method, headers, data, () => resolve());
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * kintone プラグインのプロキシ設定を読み取る。
 */
export const readProxyConfig = (
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET'
): { headers: Record<string, string>; data: Record<string, string> } | null => {
  if (typeof kintone === 'undefined' || !kintone.plugin?.app?.getProxyConfig) {
    return null;
  }
  try {
    return kintone.plugin.app.getProxyConfig(url, method) ?? null;
  } catch {
    return null;
  }
};
