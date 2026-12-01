import { createKetch, type Ketch } from '@konomi-app/ketch';

/**
 * プラグイン共通の ketch クライアントを生成します。
 */
export const createPluginKetch = (params: { pluginId: string; isDev?: boolean }): Ketch => {
  const { pluginId, isDev = false } = params;
  return createKetch({
    pluginId,
    debug: isDev,
  });
};
