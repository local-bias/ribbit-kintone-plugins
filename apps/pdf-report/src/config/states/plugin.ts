import { createDesignSystemNotifier, rbToast } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { atom } from 'jotai';
import type { ChangeEvent, ReactNode } from 'react';
import invariant from 'tiny-invariant';
import { planProxySave } from '@/lib/ai/proxy-save';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

/**
 * AI APIキーの一時入力欄（メモリのみ。プラグイン設定JSONには絶対に保存しない）
 */
export const aiApiKeyInputAtom = atom('');

export const saveErrorAtom = atom<string | null>(null);

const PROXY_SAVE_TIMEOUT_MS = 30_000;

const setKintoneProxyConfig = (
  url: string,
  method: 'POST',
  headers: Record<string, string>,
  data: Record<string, string>
): Promise<void> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('プロキシ設定の更新がタイムアウトしました'));
      }
    }, PROXY_SAVE_TIMEOUT_MS);

    try {
      kintone.plugin.app.setProxyConfig(url, method, headers, data, () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      });
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error('プロキシ設定の更新に失敗しました'));
      }
    }
  });

const getPersistedProxyKeyRegistered = (endpoint: string): boolean => {
  if (!endpoint) return false;
  try {
    const existing = kintone.plugin.app.getProxyConfig(endpoint, 'POST');
    return Boolean(existing && Object.keys(existing.headers ?? {}).length > 0);
  } catch {
    return false;
  }
};

const restored = restorePluginConfig();
const persistedProxyEndpointAtom = atom(restored.config.common.ai.registeredProxyEndpoint);

type PendingProxyCommit = {
  previousEndpoint: string;
  nextEndpoint: string;
  registeredNewUrl: string | null;
  unregisterOldUrl: string | null;
};
const pendingProxyCommitAtom = atom<PendingProxyCommit | null>(null);

const saveNotifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

const baseStore = createPluginConfigStoreBase<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => restored,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  notifier: saveNotifier,
  beforeExport: (pluginConfig) => ({
    ...pluginConfig,
    common: {
      ...pluginConfig.common,
      ai: {
        ...pluginConfig.common.ai,
        registeredProxyEndpoint: '',
      },
    },
  }),
  beforeSave: async ({ get, set, pluginConfig }) => {
    set(saveErrorAtom, null);
    const apiKey = get(aiApiKeyInputAtom);
    const persistedEndpoint = get(persistedProxyEndpointAtom);
    const plan = planProxySave(pluginConfig.common.ai, apiKey, {
      endpoint: persistedEndpoint,
      keyRegistered: getPersistedProxyKeyRegistered(persistedEndpoint),
    });

    if (!plan.ok) {
      const reasonMessages: Record<string, string> = {
        'key-required':
          'AI設定を変更または新規登録しました。APIキーを入力してから保存してください。',
        'model-required': 'AIモデル名を入力してください。',
        'invalid-model': 'AIモデル名に使用できない文字が含まれています。',
        'invalid-base-url': 'カスタムベースURLは https:// から始まる有効なURLを指定してください。',
        'azure-resource-required': 'Azure OpenAI のリソース名を正しく入力してください。',
        'azure-deployment-required': 'Azure OpenAI のデプロイ名を正しく入力してください。',
        'invalid-azure-api-version': 'Azure OpenAI の API バージョン形式が不正です。',
      };
      throw new Error(reasonMessages[plan.reason] ?? `AI設定が不正です (${plan.reason})`);
    }

    if (plan.confirmDestination && plan.register) {
      const accepted = window.confirm(
        `APIキーを次の送信先エンドポイントへ登録します。送信先に誤りがないか確認してください。\n\n${plan.register.url}`
      );
      if (!accepted) {
        throw new Error('APIキーの登録をキャンセルしました。');
      }
    }

    if (plan.register) {
      try {
        await setKintoneProxyConfig(plan.register.url, 'POST', plan.register.headers, {});
      } catch {
        throw new Error('AI APIキーの登録に失敗しました。設定を確認して再度お試しください。');
      }
    }

    // 旧送信先の解除は storePluginConfig 成功後の afterSave で実行し、保存失敗時の旧設定喪失を防ぐ
    set(pendingProxyCommitAtom, {
      previousEndpoint: pluginConfig.common.ai.registeredProxyEndpoint,
      nextEndpoint: plan.registeredProxyEndpoint,
      registeredNewUrl: plan.register ? plan.register.url : null,
      unregisterOldUrl: plan.unregister,
    });

    if (pluginConfig.common.ai.registeredProxyEndpoint !== plan.registeredProxyEndpoint) {
      set(pluginConfigAtom, {
        ...pluginConfig,
        common: {
          ...pluginConfig.common,
          ai: {
            ...pluginConfig.common.ai,
            registeredProxyEndpoint: plan.registeredProxyEndpoint,
          },
        },
      });
    }
  },
  afterSave: async ({ get, set }) => {
    const commit = get(pendingProxyCommitAtom);
    if (commit) {
      if (commit.unregisterOldUrl) {
        await setKintoneProxyConfig(commit.unregisterOldUrl, 'POST', {}, {}).catch(() => undefined);
      }
      set(persistedProxyEndpointAtom, commit.nextEndpoint);
      set(pendingProxyCommitAtom, null);
    }
    set(aiApiKeyInputAtom, '');
    set(saveErrorAtom, null);
  },
});

export const {
  pluginConfigAtom,
  configErrorAtom,
  handlePluginConditionDeleteAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = baseStore;

invariant(baseStore.commonConfigAtom, 'commonConfigAtom must be initialized');
invariant(baseStore.getCommonPropertyAtom, 'getCommonPropertyAtom must be initialized');

export const commonConfigAtom = baseStore.commonConfigAtom;
export const getCommonPropertyAtom = baseStore.getCommonPropertyAtom;

/**
 * 保存時の例外を捕捉して rbToast へ通知し、未確定の UI / プロキシ状態をロールバックする。
 */
export const updatePluginConfig = atom(null, async (get, set, actionComponent?: ReactNode) => {
  try {
    await set(baseStore.updatePluginConfig, actionComponent);
  } catch (error) {
    const pending = get(pendingProxyCommitAtom);
    if (pending) {
      const current = get(pluginConfigAtom);
      if (current.common.ai.registeredProxyEndpoint !== pending.previousEndpoint) {
        set(pluginConfigAtom, {
          ...current,
          common: {
            ...current.common,
            ai: {
              ...current.common.ai,
              registeredProxyEndpoint: pending.previousEndpoint,
            },
          },
        });
      }
      if (pending.registeredNewUrl && pending.registeredNewUrl !== pending.previousEndpoint) {
        await setKintoneProxyConfig(pending.registeredNewUrl, 'POST', {}, {}).catch(
          () => undefined
        );
      }
      set(pendingProxyCommitAtom, null);
    }

    const message = error instanceof Error ? error.message : 'プラグイン設定の保存に失敗しました。';
    set(saveErrorAtom, message);
    rbToast.error(message);
  }
});

/** インポート直後に未検証の registeredProxyEndpoint と入力中APIキーを確実にクリアする */
export const importPluginConfigAtom = atom(
  null,
  async (get, set, event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length) {
      return;
    }
    await set(baseStore.importPluginConfigAtom, event);
    const current = get(pluginConfigAtom);
    if (current.common.ai.registeredProxyEndpoint !== '') {
      set(pluginConfigAtom, {
        ...current,
        common: {
          ...current.common,
          ai: {
            ...current.common.ai,
            registeredProxyEndpoint: '',
          },
        },
      });
    }
    set(aiApiKeyInputAtom, '');
    set(saveErrorAtom, null);
  }
);

/** リセット直後に入力中APIキーをクリアする */
export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(baseStore.handlePluginConfigResetAtom);
  set(aiApiKeyInputAtom, '');
  set(saveErrorAtom, null);
});
