import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createCommonConfig, createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginCommonConfig, PluginConfig } from '@/schema/plugin-config';

export const {
  pluginConfigAtom,
  configErrorAtom,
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
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  beforeExport: (config) => ({
    ...config,
    common: { ...config.common, registeredProxyEndpoint: '' },
  }),
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
});

type CommonPropertyAtoms = {
  [K in keyof PluginCommonConfig]: ReturnType<typeof getCommonPropertyAtom<K>>;
};

export const commonPropertyAtoms = Object.fromEntries(
  (Object.keys(createCommonConfig()) as (keyof PluginCommonConfig)[]).map((key) => [
    key,
    getCommonPropertyAtom(key),
  ])
) as CommonPropertyAtoms;

/** インポート・初期化で変化しない保存済み共通設定を基準にする */
export const persistedCommonAtom = atom(restorePluginConfig().config.common);
