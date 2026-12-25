import { createPluginKetch } from '@repo/utils';
import { isDev, PLUGIN_ID } from './global';

type KetchInstance = ReturnType<typeof createPluginKetch>;

let cached: KetchInstance | undefined;

/**
 * 設定画面からの誤 import 時にモジュール評価段階で kintone.plugin.app.proxy 不在エラーを
 * 投げないよう、実呼び出し時まで初期化を遅延する。
 */
export const ketch: KetchInstance = (input, init) => {
  cached ??= createPluginKetch({
    pluginId: PLUGIN_ID,
    isDev,
  });
  return cached(input, init);
};
