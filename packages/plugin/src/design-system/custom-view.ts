import { rbToast } from '@repo/design-system';
import {
  type CreateCustomViewSyncHookOptions,
  createCustomViewSyncHook,
} from '../react/custom-view';
import type { SaveHookContext, SaveHookResult } from '../react/store-base';

export { type CreateCustomViewSyncHookOptions, createCustomViewSyncHook };

export type CreateDesignSystemCustomViewSyncHookOptions<Config> = Omit<
  CreateCustomViewSyncHookOptions<Config>,
  'onPermissionDenied'
> & {
  /**
   * システム管理権限不足（`CB_NO02`）時に表示する警告メッセージ。
   * 省略時は既定の日本語メッセージを表示します。
   */
  permissionDeniedMessage?: string;
  /**
   * 警告トーストに「プラグイン一覧へ戻る」アクションを付けるかどうか（既定: `true`）。
   */
  withReturnAction?: boolean;
  /** アクションボタンのラベル（既定: `'プラグイン一覧へ戻る'`） */
  returnLabel?: string;
  /** アクションボタンクリック時のハンドラ（既定: `() => history.back()`） */
  onReturn?: () => void;
  /**
   * エラーログ出力時に付与する接頭辞（例: `'[reconciliation]'`）。
   */
  logPrefix?: string;
  /** `CB_NO02` 発生時にカスタム処理を挟みたい場合に指定 */
  onPermissionDenied?: (error: unknown) => void;
};

/**
 * 設定保存時の `beforeSave` / `afterSave` フックとしてカスタム一覧 HTML を同期し、
 * システム管理権限不足（`CB_NO02`）時は `@repo/design-system` の `rbToast.warning` を表示して
 * 通常の成功通知を抑止（`{ skipSuccessNotification: true }`）します。
 * その他のエラー時は既定で `console.error` のみ行い、設定保存処理を中断しません。
 */
export function createDesignSystemCustomViewSyncHook<Config>(
  options: CreateDesignSystemCustomViewSyncHookOptions<Config>
): (ctx: SaveHookContext<Config>) => Promise<SaveHookResult> {
  const {
    permissionDeniedMessage = '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。',
    withReturnAction = true,
    returnLabel = 'プラグイン一覧へ戻る',
    onReturn = () => history.back(),
    logPrefix,
    onPermissionDenied,
    onError,
    ...rest
  } = options;
  const errorLabel = logPrefix
    ? `${logPrefix} ビューの更新に失敗しました:`
    : 'ビューの更新に失敗しました:';

  return async (ctx) => {
    let permissionDenied = false;
    const hook = createCustomViewSyncHook<Config>({
      ...rest,
      onPermissionDenied: (error) => {
        permissionDenied = true;
        onPermissionDenied?.(error);
        rbToast.warning(permissionDeniedMessage, {
          action: withReturnAction ? { label: returnLabel, onClick: onReturn } : undefined,
        });
      },
      onError:
        onError ??
        ((error) => {
          console.error(errorLabel, error);
        }),
    });
    await hook(ctx);
    if (permissionDenied) {
      return { skipSuccessNotification: true };
    }
    return undefined;
  };
}
