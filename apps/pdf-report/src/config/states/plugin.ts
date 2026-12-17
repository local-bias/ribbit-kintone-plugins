import { createDesignSystemNotifier, rbToast } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { atom, type SetStateAction, type WritableAtom } from 'jotai';
import type { ChangeEvent, ReactNode } from 'react';
import invariant from 'tiny-invariant';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import { planProxySave } from '@/lib/ai/proxy-save';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import {
  createConfig,
  isTemplateAppConfigured,
  migrateConfig,
  restorePluginConfig,
} from '@/lib/plugin';
import type {
  AiCommonConfig,
  AnyPluginConfig,
  FontConfig,
  PluginConfig,
  TemplateAppConfig,
} from '@/schema/plugin-config';

/**
 * AI APIキーの一時入力欄（メモリのみ。プラグイン設定JSONには絶対に保存しない）
 */
export const aiApiKeyInputAtom = atom('');

export const saveErrorAtom = atom<string | null>(null);

export type CreatedTemplateAppInfo = {
  appId: string;
  spaceId: string;
  name: string;
};

/** このセッションで API 自動作成したテンプレート管理アプリ（設定画面への導線表示に使う） */
export const createdTemplateAppAtom = atom<CreatedTemplateAppInfo | null>(null);

/** API によるテンプレート管理アプリ作成の進行中フラグ */
export const provisioningTemplateAppAtom = atom(false);

/** API によるテンプレート管理アプリ作成の最新エラー */
export const provisionTemplateAppErrorAtom = atom<string | null>(null);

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

const createSubPropertyAtom = <Parent extends Record<string, unknown>, K extends keyof Parent>(
  parentAtom: WritableAtom<Parent, [SetStateAction<Parent>], void>,
  key: K
) =>
  atom(
    (get) => get(parentAtom)[key],
    (get, set, next: SetStateAction<Parent[K]>) => {
      const prevParent = get(parentAtom);
      const prevValue = prevParent[key];
      const nextValue =
        typeof next === 'function' ? (next as (prev: Parent[K]) => Parent[K])(prevValue) : next;
      if (Object.is(prevValue, nextValue)) {
        return;
      }
      set(parentAtom, { ...prevParent, [key]: nextValue });
    }
  );

// ─── 共通設定セクション別・細分化 atom ─────────────────

export const templateAppConfigAtom = getCommonPropertyAtom('templateApp');
export const fontsConfigAtom = getCommonPropertyAtom('fonts');
export const aiConfigAtom = getCommonPropertyAtom('ai');

export const templateAppIdRawAtom = atom((get) => get(templateAppConfigAtom).appId);
export const templateAppIdAtom = atom((get) => get(templateAppConfigAtom).appId.trim());
export const hasTemplateAppIdAtom = atom((get) => get(templateAppIdAtom) !== '');
export const hasTemplateBasePdfFieldAtom = atom((get) =>
  Boolean(get(templateAppConfigAtom).basePdfFieldCode)
);
export const isTemplateAppConfiguredAtom = atom((get) =>
  isTemplateAppConfigured({ templateApp: get(templateAppConfigAtom) })
);

export const selectTemplateAppAtom = atom(null, (get, set, nextAppId: string) => {
  const prev = get(templateAppConfigAtom);
  if (nextAppId === prev.appId) {
    return;
  }
  set(templateAppConfigAtom, {
    appId: nextAppId,
    nameFieldCode: '',
    basePdfFieldCode: '',
    continuationPdfFieldCode: '',
    schemaFieldCode: '',
    fontFieldCode: '',
  });
});

export const templateNameFieldCodeAtom = createSubPropertyAtom<TemplateAppConfig, 'nameFieldCode'>(
  templateAppConfigAtom,
  'nameFieldCode'
);
export const templateSchemaFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'schemaFieldCode'
>(templateAppConfigAtom, 'schemaFieldCode');
export const templateBasePdfFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'basePdfFieldCode'
>(templateAppConfigAtom, 'basePdfFieldCode');
export const templateContinuationPdfFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'continuationPdfFieldCode'
>(templateAppConfigAtom, 'continuationPdfFieldCode');
export const templateFontFieldCodeAtom = createSubPropertyAtom<TemplateAppConfig, 'fontFieldCode'>(
  templateAppConfigAtom,
  'fontFieldCode'
);

export const fontDefaultPresetAtom = createSubPropertyAtom<FontConfig, 'defaultPreset'>(
  fontsConfigAtom,
  'defaultPreset'
);
export const customFontUrlAtom = createSubPropertyAtom<FontConfig, 'customFontUrl'>(
  fontsConfigAtom,
  'customFontUrl'
);

export const aiProviderTypeAtom = createSubPropertyAtom<AiCommonConfig, 'providerType'>(
  aiConfigAtom,
  'providerType'
);
export const aiModelAtom = createSubPropertyAtom<AiCommonConfig, 'model'>(aiConfigAtom, 'model');
export const aiBaseUrlAtom = createSubPropertyAtom<AiCommonConfig, 'baseUrl'>(
  aiConfigAtom,
  'baseUrl'
);
export const aiAzureResourceNameAtom = createSubPropertyAtom<AiCommonConfig, 'azureResourceName'>(
  aiConfigAtom,
  'azureResourceName'
);
export const aiAzureDeploymentNameAtom = createSubPropertyAtom<
  AiCommonConfig,
  'azureDeploymentName'
>(aiConfigAtom, 'azureDeploymentName');
export const aiAzureApiVersionAtom = createSubPropertyAtom<AiCommonConfig, 'azureApiVersion'>(
  aiConfigAtom,
  'azureApiVersion'
);
export const aiSendPageImagesAtom = createSubPropertyAtom<AiCommonConfig, 'sendPageImages'>(
  aiConfigAtom,
  'sendPageImages'
);

export const isAiApiKeyRegisteredAtom = atom((get) => {
  const ai = get(aiConfigAtom);
  if (!ai.registeredProxyEndpoint) {
    return false;
  }
  const currentEndpoint = buildProxyEndpoint(ai);
  return currentEndpoint.ok && ai.registeredProxyEndpoint === currentEndpoint.endpoint.url;
});

// ─── 条件設定用 atom ──────────────────────────────────

export const conditionNameAtom = getConditionPropertyAtom('name');
export const conditionEnabledAtom = getConditionPropertyAtom('enabled');
export const conditionTemplateRecordIdAtom = getConditionPropertyAtom('templateRecordId');
export const conditionDetailOutputAtom = getConditionPropertyAtom('detailOutput');
export const conditionIndexOutputAtom = getConditionPropertyAtom('indexOutput');
export const conditionFileNameTemplateAtom = getConditionPropertyAtom('fileNameTemplate');
export const conditionZipFileNameTemplateAtom = getConditionPropertyAtom('zipFileNameTemplate');
export const conditionMemoAtom = getConditionPropertyAtom('memo');

export const selectTemplateRecordAtom = atom(
  null,
  (get, set, payload: { recordId: string; fallbackName?: string; conditionId?: string | null }) => {
    const targetId =
      payload.conditionId !== undefined ? payload.conditionId : get(selectedConditionIdAtom);
    if (!targetId) {
      return;
    }
    const trimmedFallback = payload.fallbackName?.trim() ?? '';
    set(pluginConditionsAtom, (prev) => {
      let changed = false;
      const next = prev.map((condition) => {
        if (condition.id !== targetId) {
          return condition;
        }
        const nextName =
          trimmedFallback && !condition.name.trim() ? trimmedFallback : condition.name;
        if (condition.templateRecordId === payload.recordId && condition.name === nextName) {
          return condition;
        }
        changed = true;
        return {
          ...condition,
          templateRecordId: payload.recordId,
          name: nextName,
        };
      });
      return changed ? next : prev;
    });
  }
);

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
    set(createdTemplateAppAtom, null);
    set(provisionTemplateAppErrorAtom, null);
  }
);

/** リセット直後に入力中APIキー・作成状態をクリアする */
export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(baseStore.handlePluginConfigResetAtom);
  set(aiApiKeyInputAtom, '');
  set(saveErrorAtom, null);
  set(createdTemplateAppAtom, null);
  set(provisionTemplateAppErrorAtom, null);
});
