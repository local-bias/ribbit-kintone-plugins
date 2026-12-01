import { setPluginProxyConfig } from '@konomi-app/kintone-utilities';
import { createPluginConfigStore } from '@repo/plugin/react';
import { atomWithDefault } from 'jotai/utils';
import { OPENAI_ENDPOINT_ROOT, PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

export const openaiApiKeyAtom = atomWithDefault<string>(() => {
  const proxyConfig = kintone.plugin.app.getProxyConfig(OPENAI_ENDPOINT_ROOT, 'POST');
  return proxyConfig?.headers?.Authorization?.replace('Bearer ', '') ?? '';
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
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  beforeSave: async ({ get }) => {
    const apiKey = get(openaiApiKeyAtom);
    await setPluginProxyConfig(
      OPENAI_ENDPOINT_ROOT,
      'POST',
      { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      {}
    );
  },
});
