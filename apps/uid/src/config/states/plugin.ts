import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, type PluginConfig, restorePluginConfig } from '@/lib/plugin';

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
  isConditionIdUnselectedAtom: commonSettingsShownAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, Parameters<typeof migrateConfig>[0]>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
});

export const modeAtom = getConditionPropertyAtom('mode');
export const isIDRegenerateButtonShownAtom = getConditionPropertyAtom('isIDRegenerateButtonShown');
export const isFieldDisabledAtom = getConditionPropertyAtom('isFieldDisabled');
export const idRegenerateButtonLabelAtom = getConditionPropertyAtom('idRegenerateButtonLabel');
export const idRegenerateButtonShownEventsAtom = getConditionPropertyAtom(
  'idRegenerateButtonShownEvents'
);
export const isBulkRegenerateButtonShownAtom = getConditionPropertyAtom(
  'isBulkRegenerateButtonShown'
);
export const isBulkRegenerateButtonLimitedAtom = getConditionPropertyAtom(
  'isBulkRegenerateButtonLimited'
);
