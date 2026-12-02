import { createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const configErrorAtom = atom<Error | null>(configError ?? null);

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
} = createToastPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => initialConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  saveWithReturnAction: true,
  beforeSave: ({ set, pluginConfig }) => {
    // 境界外の数値入力（空欄による 0 など）を保存前に安全な範囲へ正規化する
    set(pluginConfigAtom, migrateConfig(pluginConfig));
  },
});
