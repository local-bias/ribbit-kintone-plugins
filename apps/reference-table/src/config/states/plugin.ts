import { createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import {
  createConfig,
  getNewRelatedQueryCondition,
  migrateConfig,
  restorePluginConfig,
} from '@/lib/plugin';
import type { AnyPluginConfig, PluginCondition, PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig } = restorePluginConfig();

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
});

export const targetSpaceIdAtom = getConditionPropertyAtom('targetSpaceId');
export const relatedAppIdAtom = getConditionPropertyAtom('relatedAppId');
export const relatedAppGuestSpaceIdAtom = getConditionPropertyAtom('relatedAppGuestSpaceId');
export const currentAppFieldCodeAtom = getConditionPropertyAtom('currentAppFieldCode');
export const relatedAppFieldCodeAtom = getConditionPropertyAtom('relatedAppFieldCode');
export const relatedQueryConditionsAtom = getConditionPropertyAtom('relatedQueryConditions');
export const relatedSubtableCodeAtom = getConditionPropertyAtom('relatedSubtableCode');
export const relatedRecordFieldCodesAtom = getConditionPropertyAtom('relatedRecordFieldCodes');
export const subtableFieldCodesAtom = getConditionPropertyAtom('subtableFieldCodes');
export const mergeRelatedRecordFieldsAtom = getConditionPropertyAtom('mergeRelatedRecordFields');
export const filterSubtableRowsByMatchingFieldAtom = getConditionPropertyAtom(
  'filterSubtableRowsByMatchingField'
);
export const showFieldAggregationsAtom = getConditionPropertyAtom('showFieldAggregations');
export const enableCsvExportAtom = getConditionPropertyAtom('enableCsvExport');
export const recordsPerPageAtom = getConditionPropertyAtom('recordsPerPage');
export const aggregationRoundingModeAtom = getConditionPropertyAtom('aggregationRoundingMode');
export const aggregationDecimalDigitsAtom = getConditionPropertyAtom('aggregationDecimalDigits');
export const relatedFilterConditionsAtom = getConditionPropertyAtom('relatedFilterConditions');
export const sortFieldCodeAtom = getConditionPropertyAtom('sortFieldCode');
export const sortOrderAtom = getConditionPropertyAtom('sortOrder');

const updateFirstRelatedQueryCondition = (
  condition: PluginCondition,
  relatedAppFieldCode: string
): PluginCondition['relatedQueryConditions'] => {
  const [firstCondition, ...restConditions] = condition.relatedQueryConditions;
  if (!firstCondition) {
    return [
      {
        ...getNewRelatedQueryCondition(),
        currentAppFieldCode: condition.currentAppFieldCode,
        relatedAppFieldCode,
      },
    ];
  }

  return [
    {
      ...firstCondition,
      currentAppFieldCode: firstCondition.currentAppFieldCode || condition.currentAppFieldCode,
      relatedAppFieldCode,
    },
    ...restConditions,
  ];
};

export const handleRelatedAppChangeAtom = atom(
  null,
  (get, set, params: { relatedAppId: string; relatedAppGuestSpaceId: string }) => {
    const selectedConditionId = get(selectedConditionIdAtom);
    set(pluginConfigAtom, (prev) => ({
      ...prev,
      conditions: prev.conditions.map((condition) =>
        condition.id === selectedConditionId
          ? {
              ...condition,
              relatedAppId: params.relatedAppId,
              relatedAppGuestSpaceId: params.relatedAppGuestSpaceId,
              relatedAppFieldCode: '',
              relatedQueryConditions: [getNewRelatedQueryCondition()],
              relatedSubtableCode: '',
              relatedRecordFieldCodes: [],
              subtableFieldCodes: [],
              filterSubtableRowsByMatchingField: false,
              sortFieldCode: '$id',
            }
          : condition
      ),
    }));
  }
);

export const handleRelatedAppFieldChangeAtom = atom(null, (get, set, fieldCode: string) => {
  const selectedConditionId = get(selectedConditionIdAtom);
  set(pluginConfigAtom, (prev) => ({
    ...prev,
    conditions: prev.conditions.map((condition) =>
      condition.id === selectedConditionId
        ? {
            ...condition,
            relatedAppFieldCode: fieldCode,
            relatedQueryConditions: updateFirstRelatedQueryCondition(condition, fieldCode),
            filterSubtableRowsByMatchingField: false,
          }
        : condition
    ),
  }));
});

export const handleRelatedSubtableChangeAtom = atom(null, (get, set, subtableCode: string) => {
  const selectedConditionId = get(selectedConditionIdAtom);
  set(pluginConfigAtom, (prev) => ({
    ...prev,
    conditions: prev.conditions.map((condition) =>
      condition.id === selectedConditionId
        ? { ...condition, relatedSubtableCode: subtableCode, subtableFieldCodes: [] }
        : condition
    ),
  }));
});
