import { KintoneEventManager } from '@konomi-app/kintone-utilities';

export type CreatePluginEventManagerParams = {
  pluginName: string;
  isProd: boolean;
  /** エラー発生時に event.error へ設定する文言（関数指定時はエラー発生時に評価） */
  errorMessage?: string | (() => string);
  /** console.error 出力時のラベル（既定値: 'エラー'） */
  errorLogLabel?: string | (() => string);
  /** ログのプレフィックス（既定値: `[${pluginName}] `、`false` で付与しない） */
  logPrefix?: string | false;
};

/**
 * プラグイン共通の{@link KintoneEventManager}を生成します。
 *
 * 各プラグインでイベントハンドラを登録する際の共通設定(エラーハンドリング・ログ出力)を
 * まとめたファクトリです。
 *
 * @example
 * ```ts
 * import { createPluginEventManager } from '@repo/plugin';
 * import { PLUGIN_NAME } from './constants';
 * import { isProd } from './global';
 *
 * export const manager = createPluginEventManager({ pluginName: PLUGIN_NAME, isProd });
 * ```
 */
export const createPluginEventManager = (params: CreatePluginEventManagerParams) => {
  const { pluginName, isProd, errorMessage, errorLogLabel, logPrefix } = params;
  return new KintoneEventManager({
    errorHandler: (error, props) => {
      const { event } = props;
      event.error =
        typeof errorMessage === 'function'
          ? errorMessage()
          : (errorMessage ?? `プラグイン「${pluginName}」の処理内でエラーが発生しました。`);
      const label =
        typeof errorLogLabel === 'function' ? errorLogLabel() : (errorLogLabel ?? 'エラー');
      console.error(label, error);
      return event;
    },
    ...(logPrefix === false ? {} : { logPrefix: logPrefix ?? `[${pluginName}] ` }),
    logDisabled: isProd,
  });
};
