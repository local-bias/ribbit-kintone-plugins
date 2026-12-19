import { resolvePluginKey } from '@repo/utils';
import { type FC, useContext } from 'react';
import { PluginConfigContext } from '../../context';
import Alert from './alert';
import { useNewVersion } from './hooks';

const NotificationContent: FC = () => {
  const { hasNewVersion, currentVersion, latestVersion } = useNewVersion();

  if (!hasNewVersion || !currentVersion || !latestVersion) {
    return null;
  }

  return <Alert currentVersion={currentVersion} latestVersion={latestVersion} />;
};

export type NotificationProps = {
  /** 更新確認と通知表示を有効にするか（既定: `true`） */
  enabled?: boolean;
};

export const Notification: FC<NotificationProps> = ({ enabled = true }) => {
  const { config } = useContext(PluginConfigContext);

  if (!enabled || !config || !resolvePluginKey(config)) {
    return null;
  }

  return <NotificationContent />;
};
