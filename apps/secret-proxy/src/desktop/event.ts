import config from '@/../plugin.config.mjs';
import { PLUGIN_ID } from '@/lib/global';
import { restorePluginConfig } from '@/lib/plugin';
import { createKintoneProxyTransport, createSecretProxyApi } from '@/lib/secret-proxy-api';
import { registerGlobalSecretProxy } from './register';

/**
 * PC・モバイルのどちらの画面でも、スクリプト読み込み直後から
 * カスタマイズ JS が `window.ribbitSecretProxy` を利用できるよう即時登録する。
 */
const bootstrapSecretProxy = () => {
  const { config: pluginConfig } = restorePluginConfig();
  const transport = createKintoneProxyTransport(PLUGIN_ID);
  const api = createSecretProxyApi({
    conditions: pluginConfig.conditions,
    transport,
    version: config.manifest.base.version,
  });

  registerGlobalSecretProxy(api);
};

bootstrapSecretProxy();
