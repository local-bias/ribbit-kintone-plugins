import { getPluginUpdateSnapshot, resolvePluginKey, subscribePluginUpdate } from '@repo/utils';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { usePluginConfig } from '../../hooks';

export const useNewVersion = () => {
  const { config } = usePluginConfig();
  const pluginKey = resolvePluginKey(config);
  const currentVersion = config?.manifest?.base?.version;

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

  return {
    hasNewVersion: result.hasUpdate,
    currentVersion: result.currentVersion,
    latestVersion: result.latestVersion,
  };
};
