import { createDesignSystemNotifier } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import {
  type AnyPluginConfig,
  LatestPluginConfigSchema,
  type PluginConfig,
} from '@/schema/plugin-config';
import { currentAppFormFieldsAtom, syncConditionsSubtableCode } from './form-fields';

const migrateImportedConfig = (parsed: unknown): PluginConfig => {
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('conditions' in parsed) ||
    !Array.isArray(parsed.conditions)
  ) {
    throw new Error('Invalid plugin config structure');
  }
  const migrated = migrateConfig(parsed as AnyPluginConfig);
  const validated = LatestPluginConfigSchema.safeParse(migrated);
  if (!validated.success) {
    throw validated.error;
  }
  return validated.data;
};

const notifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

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
  isConditionIdUnselectedAtom,
} = createPluginConfigStoreBase<PluginConfig, unknown>({
  restorePluginConfig,
  createConfig,
  migrateConfig: migrateImportedConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  initialSelection: 'first',
  notifier,
  beforeSave: async ({ get, set, pluginConfig }) => {
    try {
      const fields = await get(currentAppFormFieldsAtom);
      const syncedConditions = syncConditionsSubtableCode(pluginConfig.conditions, fields);
      if (syncedConditions !== pluginConfig.conditions) {
        set(pluginConfigAtom, {
          ...pluginConfig,
          conditions: syncedConditions,
        });
      }
    } catch {
      // フォーム定義の取得に失敗した場合は既存の設定値を維持して保存を継続する
    }
  },
});

export const targetFieldCodeAtom = getConditionPropertyAtom('targetFieldCode');
export const targetSubtableCodeAtom = getConditionPropertyAtom('targetSubtableCode');
export const calculationsAtom = getConditionPropertyAtom('calculations');
export const unmatchedBehaviorAtom = getConditionPropertyAtom('unmatchedBehavior');
export const isTargetFieldDisabledAtom = getConditionPropertyAtom('isTargetFieldDisabled');
export const isBulkUpdateButtonVisibleAtom = getConditionPropertyAtom('isBulkUpdateButtonVisible');
