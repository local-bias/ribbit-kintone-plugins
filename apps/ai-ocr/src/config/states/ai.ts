import { rbToast } from '@repo/design-system';
import { atom } from 'jotai';
import type { ChangeEvent } from 'react';
import { planProxySave } from '@/lib/ai/proxy-save';
import { t } from '@/lib/i18n';
import {
  configErrorAtom,
  importPluginConfigAtom,
  persistedCommonAtom,
  pluginConfigAtom,
  selectedConditionIdAtom,
  updatePluginConfig,
} from './plugin';

/** 入力中のAPIキー。保存したらメモリーから消去する */
export const apiKeyInputAtom = atom('');

export const persistedEndpointAtom = atom(
  (get) => get(persistedCommonAtom).registeredProxyEndpoint
);

const setProxyConfig = (url: string, headers: Record<string, string>): Promise<void> =>
  new Promise((resolve, reject) => {
    try {
      kintone.plugin.app.setProxyConfig(url, 'POST', headers, {}, () => resolve());
    } catch (error) {
      reject(error);
    }
  });

export const isProxyKeyRegistered = (url: string): boolean => {
  if (url === '') return false;
  try {
    const saved = kintone.plugin.app.getProxyConfig(url, 'POST') as {
      headers?: Record<string, unknown>;
    } | null;
    return Object.keys(saved?.headers ?? {}).length > 0;
  } catch {
    return false;
  }
};

export type ConfirmDestination = (url: string) => Promise<boolean>;

export const saveConfigAtom = atom(
  null,
  async (get, set, callbacks?: { confirmDestination?: ConfirmDestination }) => {
    if (get(configErrorAtom) !== null) {
      rbToast.error(t('common.config.error.restoreSaveBlocked'));
      return;
    }

    const config = get(pluginConfigAtom);
    const persisted = get(persistedEndpointAtom);
    const plan = planProxySave(config.common, get(apiKeyInputAtom), {
      endpoint: persisted,
      keyRegistered: config.common.providerType !== 'kintone' && isProxyKeyRegistered(persisted),
    });

    if (!plan.ok) {
      set(selectedConditionIdAtom, null);
      rbToast.error(t(`config.ai.error.${plan.reason}`));
      return;
    }

    if (plan.register !== null && plan.confirmDestination) {
      const confirmed = callbacks?.confirmDestination
        ? await callbacks.confirmDestination(plan.register.url)
        : window.confirm(t('config.ai.confirmDestination', plan.register.url));
      if (config !== get(pluginConfigAtom)) return;
      if (!confirmed) return;
    }

    try {
      if (plan.register !== null) {
        await setProxyConfig(plan.register.url, plan.register.headers);
      }
    } catch {
      rbToast.error(t('config.ai.error.proxy'));
      return;
    }

    try {
      if (plan.unregister !== null) {
        await setProxyConfig(plan.unregister, {});
      }
    } catch {
      if (plan.register !== null) {
        await setProxyConfig(plan.register.url, {}).catch(() => {});
      }
      rbToast.error(t('config.ai.error.proxy'));
      return;
    }

    const nextCommon = {
      ...config.common,
      registeredProxyEndpoint: plan.registeredProxyEndpoint,
    };
    set(pluginConfigAtom, { ...config, common: nextCommon });
    set(apiKeyInputAtom, '');

    try {
      await set(updatePluginConfig);
      set(persistedCommonAtom, nextCommon);
    } catch (error) {
      const prevPersisted = get(persistedCommonAtom);
      set(persistedCommonAtom, {
        ...prevPersisted,
        registeredProxyEndpoint: plan.registeredProxyEndpoint,
      });
      throw error;
    }
  }
);

export const importConfigAtom = atom(
  null,
  async (get, set, event: ChangeEvent<HTMLInputElement>) => {
    await set(importPluginConfigAtom, event);
    const config = get(pluginConfigAtom);
    set(pluginConfigAtom, {
      ...config,
      common: { ...config.common, registeredProxyEndpoint: '' },
    });
    set(apiKeyInputAtom, '');
  }
);
