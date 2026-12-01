import { enqueueSnackbar } from 'notistack';
import type { PluginConfigNotifier } from './notifier';

/**
 * 既定の通知実装（notistack）。
 */
export const notistackConfigNotifier: PluginConfigNotifier = {
  success: (message, options) => {
    enqueueSnackbar(message, {
      variant: 'success',
      ...(options?.action ? { action: options.action } : {}),
    });
  },
  error: (message) => {
    enqueueSnackbar(message, { variant: 'error' });
  },
};
