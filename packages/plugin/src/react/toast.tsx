import { toast } from '@repo/ui/web-components';
import type { TranslationFunction } from '@repo/utils';
import type { PluginConfigNotifier } from './notifier';
import { ConfigSidebarBase, type ConfigSidebarPropsBase } from './sidebar-base';
import {
  type CommonPluginConfigBase,
  type CreatePluginConfigStoreParamsBase,
  createPluginConfigStoreBase,
  type PluginAtomsWithCommon,
  type PluginAtomsWithoutCommon,
  type PluginConfigBase,
  type StoreActions,
} from './store-base';

export { ConfigFooter } from './footer';
export { type PluginConfigNotifier, silentConfigNotifier } from './notifier';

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
  params: ToastStoreParams<Config, AnyConfig> & {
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
