import { Alert, LinkButton } from '@repo/design-system';
import {
  getPluginUpdateNoticeLabels,
  getPluginUpdateSnapshot,
  type PluginVersionMeta,
  resolvePluginKey,
  resolvePluginReleasePageUrl,
  subscribePluginUpdate,
} from '@repo/utils';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

export interface DesignSystemVersionNoticeProps {
  config: PluginVersionMeta;
}

/**
 * インストール済みバージョンより新しいバージョンが CDN に公開されている場合、
 * リリースページへの案内アラートを表示する。
 */
export function DesignSystemVersionNotice({ config }: DesignSystemVersionNoticeProps) {
  const pluginKey = resolvePluginKey(config);
  const currentVersion = config.manifest?.base?.version;

  const checkParams = useMemo(
    () => (pluginKey ? { pluginKey, currentVersion } : null),
    [pluginKey, currentVersion]
  );

  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribePluginUpdate(checkParams, onStoreChange),
    [checkParams]
  );
  const getSnapshot = useCallback(() => getPluginUpdateSnapshot(checkParams), [checkParams]);

  const result = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (!result.hasUpdate || !result.currentVersion || !result.latestVersion) {
    return null;
  }

  const releasePageUrl = resolvePluginReleasePageUrl(config);
  const labels = getPluginUpdateNoticeLabels({
    currentVersion: result.currentVersion,
    latestVersion: result.latestVersion,
  });

  return (
    <Alert
      tone='info'
      title={labels.title}
      action={
        <LinkButton
          variant='primary'
          size='sm'
          href={releasePageUrl}
          target='_blank'
          rel='noopener noreferrer'
        >
          {labels.actionLabel}
        </LinkButton>
      }
    >
      <p className='m-0'>{labels.description}</p>
    </Alert>
  );
}
