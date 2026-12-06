import {
  getPluginIntegrationApi,
  INDEX_TOOLTIP_INTEGRATION,
  type IndexTooltipApi,
  subscribePluginIntegration,
} from '@repo/plugin';
import { createContext, useCallback, useContext, useId, useSyncExternalStore } from 'react';
import { isDev } from '@/lib/global';

export const IndexTooltipVisibilityContext = createContext(true);

function getIndexTooltipApi() {
  const api = getPluginIntegrationApi<IndexTooltipApi>(INDEX_TOOLTIP_INTEGRATION.globalKey);
  if (
    api?.version === INDEX_TOOLTIP_INTEGRATION.version &&
    typeof api.mountIndexTooltip === 'function'
  ) {
    return api;
  }
  return undefined;
}

function subscribe(onChange: () => void) {
  return subscribePluginIntegration<IndexTooltipApi>({
    ...INDEX_TOOLTIP_INTEGRATION,
    onReady: onChange,
  });
}

export function useIndexTooltipApi() {
  const isVisible = useContext(IndexTooltipVisibilityContext);
  const api = useSyncExternalStore(subscribe, getIndexTooltipApi);
  return isVisible ? api : undefined;
}

export function HeaderTooltip({ api, fieldCode }: { api: IndexTooltipApi; fieldCode: string }) {
  const slotName = useId();
  const mountTooltip = useCallback(
    (slot: HTMLSlotElement | null) => {
      if (!slot) {
        return;
      }
      try {
        return api.mountIndexTooltip(fieldCode, slot);
      } catch (error) {
        isDev && console.error('[plugin] 一覧のツールチップを表示できませんでした', error);
        return undefined;
      }
    },
    [api, fieldCode]
  );

  return <slot name={slotName} ref={mountTooltip} />;
}
