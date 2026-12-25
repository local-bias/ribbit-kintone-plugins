import { createDesignSystemNotifier, type DesignSystemNotifierOptions } from '@repo/design-system';
import type { PluginConfigNotifier } from '../store/notifier';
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
} from '../store/store-base';

export type DesignSystemSingleStoreParams<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
> = CreateSinglePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 保存完了通知に「プラグイン一覧へ戻る」アクション付きトーストを使うかどうか（既定: `true`） */
  saveWithReturnAction?: boolean;
  /** 通知アダプタを上書きする場合に指定 */
  notifier?: PluginConfigNotifier;
  /** `createDesignSystemNotifier` へ渡す追加オプション */
  notifierOptions?: Omit<DesignSystemNotifierOptions, 'saveWithReturnAction'>;
};

export type DesignSystemStoreParams<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
> = CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 保存完了通知に「プラグイン一覧へ戻る」アクション付きトーストを使うかどうか（既定: `true`） */
  saveWithReturnAction?: boolean;
  /** 通知アダプタを上書きする場合に指定 */
  notifier?: PluginConfigNotifier;
  /** `createDesignSystemNotifier` へ渡す追加オプション */
  notifierOptions?: Omit<DesignSystemNotifierOptions, 'saveWithReturnAction'>;
};

function resolveNotifier(params: {
  t: CreateSinglePluginConfigStoreParamsBase<Record<string, unknown>>['t'];
  saveWithReturnAction?: boolean;
  notifier?: PluginConfigNotifier;
  notifierOptions?: Omit<DesignSystemNotifierOptions, 'saveWithReturnAction'>;
}): PluginConfigNotifier {
  if (params.notifier) {
    return params.notifier;
  }
  const { t, saveWithReturnAction = true, notifierOptions } = params;
  return createDesignSystemNotifier({
    saveDescription: t('common.config.toast.save.description'),
    returnLabel: t('common.config.button.return'),
    ...notifierOptions,
    saveWithReturnAction,
  });
}

/**
 * 単一設定（`conditions` 配列を持たない設定オブジェクト）向けの `@repo/design-system` トースト通知ストアを生成します。
 */
export function createDesignSystemSinglePluginConfigStore<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
>(params: DesignSystemSingleStoreParams<Config, AnyConfig>): SingleStoreActions<Config> {
  const { saveWithReturnAction, notifier, notifierOptions, ...rest } = params;
  return createSinglePluginConfigStoreBase({
    ...rest,
    notifier: resolveNotifier({
      t: rest.t,
      saveWithReturnAction,
      notifier,
      notifierOptions,
    }),
  });
}

/**
 * 共通設定(`common`)を持たないプラグイン設定向け（`@repo/design-system` トースト通知）。
 */
export function createDesignSystemPluginConfigStore<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
>(
  params: Omit<DesignSystemStoreParams<Config, AnyConfig>, 'initialSelection'> & {
    enableCommonCondition: false;
  }
): StoreActions<Config> & PluginAtomsWithoutCommon<Config>;

/**
 * 共通設定(`common`)を持つプラグイン設定向け（`@repo/design-system` トースト通知、既定）。
 */
export function createDesignSystemPluginConfigStore<
  Config extends CommonPluginConfigBase,
  AnyConfig = unknown,
>(
  params: DesignSystemStoreParams<Config, AnyConfig> & {
    enableCommonCondition?: true;
  }
): StoreActions<Config> & PluginAtomsWithCommon<Config>;

/**
 * `@repo/design-system` の `rbToast` 通知を使用するプラグイン設定ストアを生成します。
 */
export function createDesignSystemPluginConfigStore<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: DesignSystemStoreParams<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
  }
  // biome-ignore lint/suspicious/noExplicitAny: オーバーロード実装の戻り値型は呼び出し側オーバーロードで厳密に規定される
): any {
  const { saveWithReturnAction, notifier, notifierOptions, ...rest } = params;
  return createPluginConfigStoreBase({
    ...rest,
    notifier: resolveNotifier({
      t: rest.t,
      saveWithReturnAction,
      notifier,
      notifierOptions,
    }),
  });
}
