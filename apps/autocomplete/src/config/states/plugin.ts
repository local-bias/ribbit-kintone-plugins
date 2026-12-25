import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, type PluginConfig, restorePluginConfig } from '@/lib/plugin';
import { kintoneAppsAtom } from './kintone';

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
  isConditionIdUnselectedAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, Parameters<typeof migrateConfig>[0]>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
});

export const srcFieldCodeAtom = getConditionPropertyAtom('srcFieldCode');

export const srcAppIdAtom = getConditionPropertyAtom('srcAppId');

export const handleSrcAppChangeAtom = atom(null, async (get, set, value: string) => {
  set(srcAppIdAtom, value);

  const allApps = await get(kintoneAppsAtom);
  const srcApp = allApps.find((app) => app.appId === value);
  if (!srcApp) {
    return;
  }
});
