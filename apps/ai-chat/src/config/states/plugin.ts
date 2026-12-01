import { getViews, setPluginProxyConfig, updateViews } from '@konomi-app/kintone-utilities';
import { createPluginConfigStore } from '@repo/plugin/react';
import { produce } from 'immer';
import { atom } from 'jotai';
import { atomWithDefault } from 'jotai/utils';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import {
  OPENAI_ENDPOINT_ROOT,
  OPENROUTER_ENDPOINT_ROOT,
  PLUGIN_NAME,
  VIEW_ROOT_ID,
} from '@/lib/static';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import { currentAppIdAtom } from './kintone';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const pluginConfigErrorAtom = atom<Error | null>(configError ?? null);

export const openrouterApiKeyAtom = atomWithDefault<string>(() => {
  const proxyConfig = kintone.plugin.app.getProxyConfig(OPENROUTER_ENDPOINT_ROOT, 'POST');
  return proxyConfig?.headers.Authorization.replace('Bearer ', '') ?? '';
});

export const openaiApiKeyAtom = atomWithDefault<string>(() => {
  const proxyConfig = kintone.plugin.app.getProxyConfig(OPENAI_ENDPOINT_ROOT, 'POST');
  return proxyConfig?.headers.Authorization.replace('Bearer ', '') ?? '';
});

export const {
  pluginConfigAtom,
  handlePluginConfigResetAtom,
  handlePluginConditionDeleteAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  commonConfigAtom,
  isConditionIdUnselectedAtom,
  getCommonPropertyAtom,
} = createPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => initialConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  beforeSave: async ({ get, pluginConfig }) => {
    const app = get(currentAppIdAtom);
    const { views } = await getViews({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    });

    const newViews = produce(views, (draft) => {
      const viewId = pluginConfig.common.viewId;
      for (const view of Object.values(draft)) {
        if (view.id === viewId && view.type === 'CUSTOM') {
          view.html = `<div id='${VIEW_ROOT_ID}'></div>`;
          view.pager = false;
        }
      }
    });

    await updateViews({
      app,
      views: newViews,
      guestSpaceId: GUEST_SPACE_ID,
      debug: process.env.NODE_ENV === 'development',
    });
  },
  afterSave: async ({ get }) => {
    const proxyConfig = [
      { endpoint: OPENAI_ENDPOINT_ROOT, apiKey: get(openaiApiKeyAtom) },
      { endpoint: OPENROUTER_ENDPOINT_ROOT, apiKey: get(openrouterApiKeyAtom) },
    ];

    for (const { endpoint, apiKey } of proxyConfig) {
      await setPluginProxyConfig(
        endpoint,
        'POST',
        { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        {}
      );
    }
  },
});

export const providerTypeAtom = getCommonPropertyAtom('providerType');
export const viewIdAtom = getCommonPropertyAtom('viewId');
export const outputAppIdAtom = getCommonPropertyAtom('outputAppId');
export const outputAppSpaceIdAtom = getCommonPropertyAtom('outputAppSpaceId');
export const outputKeyFieldCodeAtom = getCommonPropertyAtom('outputKeyFieldCode');
export const outputContentFieldCodeAtom = getCommonPropertyAtom('outputContentFieldCode');
export const logAppIdAtom = getCommonPropertyAtom('logAppId');
export const logAppSpaceIdAtom = getCommonPropertyAtom('logAppSpaceId');
export const logAppSessionIdFieldCodeAtom = getCommonPropertyAtom('logAppSessionIdFieldCode');
export const logAppAssistantIdFieldCodeAtom = getCommonPropertyAtom('logAppAssistantIdFieldCode');
export const logAppRoleFieldCodeAtom = getCommonPropertyAtom('logAppRoleFieldCode');
export const logAppContentFieldCodeAtom = getCommonPropertyAtom('logAppContentFieldCode');
export const logAppFileFieldCodeAtom = getCommonPropertyAtom('logAppFileFieldCode');
export const enablesAnimationAtom = getCommonPropertyAtom('enablesAnimation');
export const enablesEnterAtom = getCommonPropertyAtom('enablesEnter');
export const enablesShiftEnterAtom = getCommonPropertyAtom('enablesShiftEnter');
export const outputFileFieldCodeAtom = getCommonPropertyAtom('outputFileFieldCode');

export const aiModelAtom = getConditionPropertyAtom('aiModel');
export const assistantNameAtom = getConditionPropertyAtom('name');
export const assistantDescriptionAtom = getConditionPropertyAtom('description');
export const aiIconAtom = getConditionPropertyAtom('aiIcon');
export const assistantExamplesAtom = getConditionPropertyAtom('examples');
export const maxTokensAtom = getConditionPropertyAtom('maxTokens');
export const temperatureAtom = getConditionPropertyAtom('temperature');
export const systemPromptAtom = getConditionPropertyAtom('systemPrompt');
export const promptIdAtom = getConditionPropertyAtom('promptId');
export const allowImageUploadAtom = getConditionPropertyAtom('allowImageUpload');
export const allowWebSearchAtom = getConditionPropertyAtom('allowWebSearch');
export const defaultWebSearchEnabledAtom = getConditionPropertyAtom('defaultWebSearchEnabled');
export const allowImageGenerationAtom = getConditionPropertyAtom('allowImageGeneration');
export const reasoningEffortAtom = getConditionPropertyAtom('reasoningEffort');
export const verbosityAtom = getConditionPropertyAtom('verbosity');
export const conditionEnableFactCheckAtom = getConditionPropertyAtom('enableFactCheck');
export const conditionEnableFactCheckLogAtom = getConditionPropertyAtom('enableFactCheckLog');
export const conditionAllowHtmlOutputAtom = getConditionPropertyAtom('allowHtmlOutput');
export const conditionAllowQuickRepliesAtom = getConditionPropertyAtom('allowQuickReplies');
