import type { PluginConfigNotifier } from './notifier';
import { notistackConfigNotifier } from './notistack';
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

export type {
  CommonPluginConfigBase,
  PluginConfigBase,
  SaveHookContext,
  SaveHookResult,
} from './store-base';

type SingleStoreParams<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
> = CreateSinglePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 通知アダプタ。既定値は `notistackConfigNotifier` */
  notifier?: PluginConfigNotifier;
};

/**
 * 単一設定（`conditions` 配列を持たない設定オブジェクト）向けのプラグイン設定ストアを生成します（既定通知: notistack）。
 */
export function createSinglePluginConfigStore<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
>(params: SingleStoreParams<Config, AnyConfig>): SingleStoreActions<Config> {
  return createSinglePluginConfigStoreBase({
    ...params,
    notifier: params.notifier ?? notistackConfigNotifier,
  });
}

type StoreParams<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
> = CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 通知アダプタ。既定値は `notistackConfigNotifier` */
  notifier?: PluginConfigNotifier;
};

/**
 * 共通設定(`common`)を持たないプラグイン設定向けオーバーロード。
 */
export function createPluginConfigStore<Config extends PluginConfigBase, AnyConfig = unknown>(
  params: Omit<StoreParams<Config, AnyConfig>, 'initialSelection'> & {
    enableCommonCondition: false;
  }
): StoreActions<Config> & PluginAtomsWithoutCommon<Config>;

/**
 * 共通設定(`common`)を持つプラグイン設定向けオーバーロード（既定）。
 */
export function createPluginConfigStore<Config extends CommonPluginConfigBase, AnyConfig = unknown>(
  params: StoreParams<Config, AnyConfig> & {
    enableCommonCondition?: true;
  }
): StoreActions<Config> & PluginAtomsWithCommon<Config>;

/**
 * プラグイン設定情報を操作するためのjotai atom群をまとめて生成します（既定通知: notistack）。
 */
export function createPluginConfigStore<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: StoreParams<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
  }
  // biome-ignore lint/suspicious/noExplicitAny: オーバーロード実装の戻り値型は呼び出し側オーバーロードで厳密に規定される
): any {
  return createPluginConfigStoreBase({
    ...params,
    notifier: params.notifier ?? notistackConfigNotifier,
  });
}
