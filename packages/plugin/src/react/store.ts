import type { PluginConfigNotifier } from './notifier';
import { notistackConfigNotifier } from './notistack';
import {
  type CommonPluginConfigBase,
  type CreatePluginConfigStoreParamsBase,
  createPluginConfigStoreBase,
  type PluginAtomsWithCommon,
  type PluginAtomsWithoutCommon,
  type PluginConfigBase,
  type StoreActions,
} from './store-base';

export type { CommonPluginConfigBase, PluginConfigBase, SaveHookContext } from './store-base';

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
  params: StoreParams<Config, AnyConfig> & {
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
