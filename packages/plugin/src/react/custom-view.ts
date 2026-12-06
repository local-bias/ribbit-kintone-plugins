import { getAppId, getViews, updateViews } from '@konomi-app/kintone-utilities';
import type { SaveHookContext } from './store-base';

export type CreateCustomViewSyncHookOptions<Config> = {
  /** 対象となるカスタム一覧 ID を設定オブジェクトから抽出する関数 */
  getViewIds: (pluginConfig: Config) => ReadonlyArray<string | null | undefined>;
  /** カスタム一覧の HTML に埋め込むルート要素 ID（`<div id='${viewRootId}'></div>`） */
  viewRootId: string;
  /** ルート要素へ付与する任意の class 属性（例: `'🐸'`） */
  viewRootClassName?: string;
  /** ゲストスペース ID */
  guestSpaceId?: string;
  /** デバッグログ出力有無 */
  debug?: boolean;
  /** アプリ ID の解決関数（省略時は `getAppId()` を使用） */
  resolveAppId?: (ctx: SaveHookContext<Config>) => string | number | null | undefined;
  /** ページャー有効/無効（既定: `false`） */
  pager?: boolean;
  /** システム管理権限不足（`CB_NO02`）時のハンドラ。指定時はエラーを飲み込みこの関数を呼び出す */
  onPermissionDenied?: (error: unknown) => void;
  /** その他のエラー時のハンドラ。省略時はエラーを再送出する */
  onError?: (error: unknown) => void;
};

/**
 * 設定保存時の `beforeSave` フックとして、対象カスタム一覧の HTML を更新する関数を生成します。
 */
export function createCustomViewSyncHook<Config>(
  options: CreateCustomViewSyncHookOptions<Config>
): (ctx: SaveHookContext<Config>) => Promise<void> {
  const {
    getViewIds,
    viewRootId,
    viewRootClassName,
    guestSpaceId,
    debug,
    resolveAppId,
    pager = false,
    onPermissionDenied,
    onError,
  } = options;
  const viewHtml = viewRootClassName
    ? `<div id='${viewRootId}' class='${viewRootClassName}'></div>`
    : `<div id='${viewRootId}'></div>`;

  return async (ctx) => {
    const app = resolveAppId ? resolveAppId(ctx) : getAppId();
    if (!app) {
      return;
    }

    const targetViewIds = new Set(
      getViewIds(ctx.pluginConfig).filter((id): id is string => Boolean(id))
    );

    try {
      const { views } = await getViews({
        app,
        preview: true,
        guestSpaceId,
        ...(debug !== undefined ? { debug } : {}),
      });

      const updatedViews = Object.fromEntries(
        Object.entries(views).map(([name, view]) => {
          if (view.type === 'CUSTOM' && targetViewIds.has(view.id)) {
            return [
              name,
              {
                ...view,
                html: viewHtml,
                pager,
              },
            ];
          }
          return [name, view];
        })
      );

      await updateViews({
        app,
        views: updatedViews,
        guestSpaceId,
        ...(debug !== undefined ? { debug } : {}),
      });
    } catch (error: unknown) {
      const errorObj = error as { code?: string };
      // 'CB_NO02' は kintone のシステム管理権限不足エラーコード
      if (errorObj?.code === 'CB_NO02' && onPermissionDenied) {
        onPermissionDenied(error);
        return;
      }
      if (onError) {
        onError(error);
        return;
      }
      throw error;
    }
  };
}
