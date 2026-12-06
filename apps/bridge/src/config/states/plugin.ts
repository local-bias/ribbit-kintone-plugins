import { createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { atom, type PrimitiveAtom, type WritableAtom } from 'jotai';
import type { SetStateAction } from 'react';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import { PLUGIN_NAME } from '@/lib/static';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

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
} = createToastPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  saveWithReturnAction: true,
});

const commonPropertyStateCache = new Map<string, unknown>();

type CommonPropertyAtom<K extends keyof PluginConfig['common']> = WritableAtom<
  PluginConfig['common'][K],
  [SetStateAction<PluginConfig['common'][K]>],
  void
>;

const commonPropertyState = <K extends keyof PluginConfig['common']>(
  key: K
): CommonPropertyAtom<K> => {
  const cached = commonPropertyStateCache.get(key);
  if (cached) {
    return cached as CommonPropertyAtom<K>;
  }
  const a = atom(
    (get) => get(pluginConfigAtom).common[key],
    (_get, set, newValue: SetStateAction<PluginConfig['common'][K]>) => {
      set(pluginConfigAtom, (current) => ({
        ...current,
        common: {
          ...current.common,
          // `PrimitiveAtom` として公開しているため、更新関数を渡された場合は
          // 現在の値へ適用する(そのまま格納すると値が関数になってしまう)
          [key]:
            typeof newValue === 'function'
              ? (newValue as (prev: PluginConfig['common'][K]) => PluginConfig['common'][K])(
                  current.common[key]
                )
              : newValue,
        },
      }));
    }
  );
  commonPropertyStateCache.set(key, a);
  return a as CommonPropertyAtom<K>;
};

export const getCommonPropertyState = <T extends keyof PluginConfig['common']>(property: T) =>
  commonPropertyState(property) as PrimitiveAtom<PluginConfig['common'][T]>;

export const isBulkBridgeEnabledAtom = getCommonPropertyState('isBulkBridgeEnabled');
export const isBulkBridgeUserControlEnabledAtom = getCommonPropertyState(
  'isBulkBridgeUserControlEnabled'
);
export const bulkBridgeUsersAtom = getCommonPropertyState('bulkBridgeUsers');

export const dstAppIdAtom = getConditionPropertyAtom('dstAppId');
export const dstSpaceIdAtom = getConditionPropertyAtom('dstSpaceId');
export const isDstAppGuestSpaceAtom = getConditionPropertyAtom('isDstAppGuestSpace');
export const srcKeyFieldCodeAtom = getConditionPropertyAtom('srcKeyFieldCode');
export const dstKeyFieldCodeAtom = getConditionPropertyAtom('dstKeyFieldCode');
export const bindingsAtom = getConditionPropertyAtom('bindings');
export const srcQueryAtom = getConditionPropertyAtom('srcQuery');
export const dstQueryAtom = getConditionPropertyAtom('dstQuery');
export const createIfNotExistsAtom = getConditionPropertyAtom('createIfNotExists');
export const srcConditionsAtom = getConditionPropertyAtom('srcConditions');
export const triggerEventsAtom = getConditionPropertyAtom('triggerEvents');
export const processActionsAtom = getConditionPropertyAtom('processActions');
export const processStatusesAtom = getConditionPropertyAtom('processStatuses');
export const deleteRelatedRecordsAtom = getConditionPropertyAtom('deleteRelatedRecords');
