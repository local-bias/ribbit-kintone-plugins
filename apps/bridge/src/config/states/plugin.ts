import { atom, type PrimitiveAtom, type WritableAtom } from '@repo/jotai';
import type { SetStateAction } from 'react';
import { restorePluginConfig } from '@/lib/plugin';
import { usePluginAtoms } from '@/lib/w-plugin';
import type { PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const pluginConfigAtom = atom<PluginConfig>(initialConfig);

/**
 * プラグイン設定の読み込み時に発生したエラーを保持するatom
 * エラーがない場合はnull
 */
export const configErrorAtom = atom<Error | null>(configError ?? null);

export const loadingState = atom<boolean>(false);

export const selectedConditionIdState = atom<string | null>(null);

export const {
  pluginConditionsAtom,
  selectedConditionAtom,
  hasMultipleConditionsAtom,
  selectedConditionIdAtom,
  commonConfigAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = usePluginAtoms(pluginConfigAtom, {
  enableCommonCondition: true,
});

const commonPropertyStateCache = new Map<string, any>();

type CommonPropertyAtom<K extends keyof PluginConfig['common']> = WritableAtom<
  PluginConfig['common'][K],
  [SetStateAction<PluginConfig['common'][K]>],
  void
>;

const commonPropertyState = <K extends keyof PluginConfig['common']>(
  key: K
): CommonPropertyAtom<K> => {
  if (commonPropertyStateCache.has(key)) {
    return commonPropertyStateCache.get(key)!;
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
  commonPropertyStateCache.set(key, a as any);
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
