import { toast } from '@repo/ui/web-components';
import type { TranslationFunction } from '@repo/utils';
import { ConfigErrorAlertBase, type ConfigErrorAlertProps } from './config-error-alert';
import { type CreateCustomViewSyncHookOptions, createCustomViewSyncHook } from './custom-view';
import type { PluginConfigNotifier } from './notifier';
import { ConfigSidebarBase, type ConfigSidebarPropsBase } from './sidebar-base';
import {
  type CommonPluginConfigBase,
  type CreatePluginConfigStoreParamsBase,
  type CreateSinglePluginConfigStoreParamsBase,
  createPluginConfigStoreBase,
  createSinglePluginConfigStoreBase,
  type PluginAtomsWithCommon,
  type PluginAtomsWithoutCommon,
  type PluginConfigBase,
  type SingleStoreActions,
  type StoreActions,
} from './store-base';

export {
  ConfigConditionDeleteButton,
  type ConfigConditionDeleteButtonProps,
} from './condition-delete-button';
export {
  type CreateCustomViewSyncHookOptions,
  createCustomViewSyncHook,
} from './custom-view';
export { ConfigFooter } from './footer';
export { type PluginConfigNotifier, silentConfigNotifier } from './notifier';
export { PluginThemeProvider } from './theme-provider';

export type ToastConfigNotifierOptions = {
  /** 翻訳関数（`saveWithReturnAction` 有効時のラベル・説明文取得に使用） */
  t?: TranslationFunction;
  /** 保存完了通知に「アプリ設定へ戻る」説明文とアクションボタンを付与する */
  saveWithReturnAction?: boolean;
};

/**
 * `@repo/ui/web-components` の `toast` を使用する通知アダプタを生成します。
 * `notistack` にも依存しないため、`notistack` 未導入のアプリからも安全に利用できます。
 */
export const createToastConfigNotifier = (
  options?: ToastConfigNotifierOptions
): PluginConfigNotifier => {
  const { t, saveWithReturnAction = false } = options ?? {};

  return {
    success: (message, notifyOptions) => {
      if (notifyOptions?.isSave && saveWithReturnAction) {
        toast.success(message, {
          description:
            t?.('common.config.toast.save.description') ??
            'アプリ設定に戻り、「アプリを更新」ボタンを押すと、設定が反映されます。',
          action: {
            label: t?.('common.config.button.return') ?? 'プラグイン一覧へ戻る',
            onClick: () => history.back(),
          },
          duration: 6000,
        });
        return;
      }
      toast.success(message);
    },
    error: (message) => {
      toast.error(message);
    },
  };
};

type ToastSingleStoreParams<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
> = CreateSinglePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 保存完了通知に「プラグイン一覧へ戻る」アクション付きトーストを使うかどうか */
  saveWithReturnAction?: boolean;
  /** 通知アダプタを上書きする場合に指定 */
  notifier?: PluginConfigNotifier;
};

/**
 * 単一設定（`conditions` 配列を持たない設定オブジェクト）向けの `@repo/ui/web-components` toast ストアを生成します。
 */
export function createToastSinglePluginConfigStore<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
>(params: ToastSingleStoreParams<Config, AnyConfig>): SingleStoreActions<Config> {
  const { saveWithReturnAction = false, notifier, ...rest } = params;
  return createSinglePluginConfigStoreBase({
    ...rest,
    notifier: notifier ?? createToastConfigNotifier({ t: rest.t, saveWithReturnAction }),
  });
}

type ToastStoreParams<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
> = CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 保存完了通知に「プラグイン一覧へ戻る」アクション付きトーストを使うかどうか */
  saveWithReturnAction?: boolean;
  /** 通知アダプタを上書きする場合に指定 */
  notifier?: PluginConfigNotifier;
};

/**
 * 共通設定(`common`)を持たないプラグイン設定向け（`@repo/ui/web-components` toast 通知）。
 */
export function createToastPluginConfigStore<Config extends PluginConfigBase, AnyConfig = unknown>(
  params: Omit<ToastStoreParams<Config, AnyConfig>, 'initialSelection'> & {
    enableCommonCondition: false;
  }
): StoreActions<Config> & PluginAtomsWithoutCommon<Config>;

/**
 * 共通設定(`common`)を持つプラグイン設定向け（`@repo/ui/web-components` toast 通知、既定）。
 */
export function createToastPluginConfigStore<
  Config extends CommonPluginConfigBase,
  AnyConfig = unknown,
>(
  params: ToastStoreParams<Config, AnyConfig> & {
    enableCommonCondition?: true;
  }
): StoreActions<Config> & PluginAtomsWithCommon<Config>;

/**
 * `@repo/ui/web-components` の `toast` 通知を使用するプラグイン設定ストアを生成します。
 */
export function createToastPluginConfigStore<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: ToastStoreParams<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
  }
  // biome-ignore lint/suspicious/noExplicitAny: オーバーロード実装の戻り値型は呼び出し側オーバーロードで厳密に規定される
): any {
  const { saveWithReturnAction = false, notifier, ...rest } = params;
  return createPluginConfigStoreBase({
    ...rest,
    notifier: notifier ?? createToastConfigNotifier({ t: rest.t, saveWithReturnAction }),
  });
}

type ConditionBase = { id: string };

export type ToastConfigSidebarProps<Condition extends ConditionBase> =
  ConfigSidebarPropsBase<Condition> & {
    /** 通知アダプタを上書きする場合に指定（例: `silentConfigNotifier`） */
    notifier?: PluginConfigNotifier;
  };

const defaultToastSidebarNotifier = createToastConfigNotifier();

/**
 * `@repo/ui/web-components` の `toast` 通知を使用する設定画面サイドバーです（`notistack` 非依存）。
 */
export function ToastConfigSidebar<Condition extends ConditionBase>(
  props: ToastConfigSidebarProps<Condition>
) {
  const { notifier = defaultToastSidebarNotifier, ...rest } = props;
  return <ConfigSidebarBase {...rest} notifier={notifier} />;
}

export type ToastConfigErrorAlertProps<Config> = Omit<ConfigErrorAlertProps<Config>, 'notifier'> & {
  /** 通知アダプタを上書きする場合に指定 */
  notifier?: PluginConfigNotifier;
};

/**
 * `@repo/ui/web-components` の `toast` 通知を使用する設定読み込みエラーアラートです（`notistack` 非依存）。
 */
export function ToastConfigErrorAlert<Config>(props: ToastConfigErrorAlertProps<Config>) {
  const { notifier = defaultToastSidebarNotifier, ...rest } = props;
  return <ConfigErrorAlertBase {...rest} notifier={notifier} />;
}

export type CreateToastCustomViewSyncHookOptions<Config> = Omit<
  CreateCustomViewSyncHookOptions<Config>,
  'onPermissionDenied' | 'onError'
> & {
  /** システム管理権限不足（`CB_NO02`）時の警告メッセージ */
  permissionDeniedMessage?: string;
  /** エラーログ出力時のプレフィックス（例: `[reconciliation]`） */
  logPrefix?: string;
  /** システム管理権限不足時のハンドラを上書きする場合に指定 */
  onPermissionDenied?: (error: unknown) => void;
  /** その他のエラー時のハンドラを上書きする場合に指定 */
  onError?: (error: unknown) => void;
};

const DEFAULT_PERMISSION_DENIED_MESSAGE =
  '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。';

/**
 * `@repo/ui/web-components` の `toast.warning` で権限不足（`CB_NO02`）を通知する、
 * カスタム一覧更新 `beforeSave` フックを生成します。
 */
export function createToastCustomViewSyncHook<Config>(
  options: CreateToastCustomViewSyncHookOptions<Config>
) {
  const {
    permissionDeniedMessage = DEFAULT_PERMISSION_DENIED_MESSAGE,
    logPrefix,
    onPermissionDenied,
    onError,
    ...rest
  } = options;
  const errorLabel = logPrefix
    ? `${logPrefix} ビューの更新に失敗しました:`
    : 'ビューの更新に失敗しました:';

  return createCustomViewSyncHook<Config>({
    ...rest,
    onPermissionDenied:
      onPermissionDenied ??
      (() => {
        toast.warning(permissionDeniedMessage);
      }),
    onError:
      onError ??
      ((error) => {
        console.error(errorLabel, error);
      }),
  });
}
