import { toast } from '@repo/ui/web-components';
import { useAtomCallback } from 'jotai/utils';
import { useCallback } from 'react';
import { t } from '@/lib/i18n';
import { PLUGIN_NAME } from '@/lib/statics';
import { loadingCountAtom, pluginConfigAtom } from '../states/plugin';

export const usePluginStorage = () => {
  const exportStorage = useAtomCallback(
    useCallback(async (get, set) => {
      try {
        set(loadingCountAtom, (c) => c + 1);
        const pluginConfig = get(pluginConfigAtom);
        const blob = new Blob([JSON.stringify(pluginConfig, null)], {
          type: 'application/json',
        });
        const url = (window.URL || window.webkitURL).createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${PLUGIN_NAME}-config.json`;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(t('config.toast.export'));
      } catch (error) {
        toast.error(t('config.error.export'));
        throw error;
      } finally {
        set(loadingCountAtom, (c) => c - 1);
      }
    }, [])
  );

  return { exportStorage };
};
