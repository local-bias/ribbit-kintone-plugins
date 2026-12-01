import type { PluginConfigNotifier } from './notifier';
import { notistackConfigNotifier } from './notistack';
import { ConfigSidebarBase, type ConfigSidebarPropsBase } from './sidebar-base';

type ConditionBase = { id: string };

export type ConfigSidebarProps<Condition extends ConditionBase> =
  ConfigSidebarPropsBase<Condition> & {
    /** 通知アダプタ。既定値は `notistackConfigNotifier` */
    notifier?: PluginConfigNotifier;
  };

/**
 * プラグイン設定画面のサイドバーです（既定通知: notistack）。
 */
export function ConfigSidebar<Condition extends ConditionBase>(
  props: ConfigSidebarProps<Condition>
) {
  const { notifier = notistackConfigNotifier, ...rest } = props;
  return <ConfigSidebarBase {...rest} notifier={notifier} />;
}
