import type { ReactNode } from 'react';

export type PluginConfigNotifyOptions = {
  /** 保存通知に添付するアクションコンポーネント（notistack 用） */
  action?: ReactNode;
  /** 保存完了通知かどうか（toast 側で一覧へ戻るアクション付き通知に切り替える判定に使用） */
  isSave?: boolean;
};

export type PluginConfigNotifier = {
  success: (message: string, options?: PluginConfigNotifyOptions) => void;
  error: (message: string) => void;
};

/**
 * トースト通知を行わない no-op 実装。
 */
export const silentConfigNotifier: PluginConfigNotifier = {
  success: () => {},
  error: () => {},
};
