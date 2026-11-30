import { atom } from '@repo/jotai';
import { atomWithDefault } from '@repo/jotai/utils';
import { produce } from 'immer';
import type { SetStateAction } from 'react';
import { getNewCondition, resolveTooltipDesign, restorePluginConfig } from '@/lib/plugin';
import { type ConditionWarning, getConditionWarnings } from '@/lib/tooltip-warnings';
import type {
  PluginCommonConfig,
  PluginCondition,
  PluginConfig,
  TooltipDesign,
} from '@/schema/plugin-config';
import { availableFieldCodesAtom } from './kintone';

export const pluginConfigAtom = atom<PluginConfig>(restorePluginConfig());

export const loadingAtom = atom<boolean>(false);

export const commonConfigAtom = atom(
  (get) => get(pluginConfigAtom).common,
  (_, set, newValue: SetStateAction<PluginCommonConfig>) => {
    set(pluginConfigAtom, (current) =>
      produce(current, (draft) => {
        draft.common = typeof newValue === 'function' ? newValue(draft.common) : newValue;
      })
    );
  }
);

export const pluginConditionsAtom = atom(
  (get) => get(pluginConfigAtom).conditions,
  (_, set, newValue: SetStateAction<PluginCondition[]>) => {
    set(pluginConfigAtom, (current) =>
      produce(current, (draft) => {
        draft.conditions = typeof newValue === 'function' ? newValue(draft.conditions) : newValue;
      })
    );
  }
);

/**
 * 選択中の条件ID。`null` のときは共通設定タブを表示します。
 */
export const selectedConditionIdAtom = atomWithDefault<string | null>((get) => {
  const config = get(pluginConfigAtom);
  return config.conditions[0]?.id ?? null;
});

export const isCommonSettingsSelectedAtom = atom<boolean>(
  (get) => get(selectedConditionIdAtom) === null
);

export const selectedConditionAtom = atom(
  (get) => {
    const conditions = get(pluginConditionsAtom);
    const selectedConditionId = get(selectedConditionIdAtom);
    return (
      conditions.find((condition) => condition.id === selectedConditionId) ??
      conditions[0] ??
      getNewCondition(get(commonConfigAtom))
    );
  },
  (get, set, newValue: SetStateAction<PluginCondition>) => {
    const selectedConditionId = get(selectedConditionIdAtom);
    const conditions = get(pluginConditionsAtom);
    const index = conditions.findIndex((condition) => condition.id === selectedConditionId);
    if (index === -1) {
      return;
    }
    set(pluginConfigAtom, (current) =>
      produce(current, (draft) => {
        const target = draft.conditions[index];
        if (!target) {
          return;
        }
        draft.conditions[index] = typeof newValue === 'function' ? newValue(target) : newValue;
      })
    );
  }
);

export const conditionsLengthAtom = atom<number>((get) => {
  const conditions = get(pluginConditionsAtom);
  return conditions.length;
});

export const getCommonPropertyAtom = <T extends keyof PluginCommonConfig>(property: T) =>
  atom(
    (get) => get(commonConfigAtom)[property],
    (_, set, newValue: SetStateAction<PluginCommonConfig[T]>) => {
      set(commonConfigAtom, (common) =>
        produce(common, (draft) => {
          draft[property] = typeof newValue === 'function' ? newValue(draft[property]) : newValue;
        })
      );
    }
  );

export const getConditionPropertyAtom = <T extends keyof PluginCondition>(property: T) =>
  atom(
    (get) => {
      return get(selectedConditionAtom)[property];
    },
    (_, set, newValue: SetStateAction<PluginCondition[T]>) => {
      set(selectedConditionAtom, (condition) =>
        produce(condition, (draft) => {
          draft[property] = typeof newValue === 'function' ? newValue(draft[property]) : newValue;
        })
      );
    }
  );

const pickDesign = (source: TooltipDesign): TooltipDesign => ({
  type: source.type,
  emoji: source.emoji,
  iconType: source.iconType,
  iconColor: source.iconColor,
  iconSize: source.iconSize,
  backgroundColor: source.backgroundColor,
  foregroundColor: source.foregroundColor,
  trigger: source.trigger,
  placement: source.placement,
  maxWidth: source.maxWidth,
});

export const commonDesignAtom = atom<TooltipDesign, [SetStateAction<TooltipDesign>], void>(
  (get) => pickDesign(get(commonConfigAtom)),
  (get, set, newValue) => {
    const currentDesign = pickDesign(get(commonConfigAtom));
    const nextDesign = typeof newValue === 'function' ? newValue(currentDesign) : newValue;
    set(commonConfigAtom, (common) => ({
      ...common,
      ...nextDesign,
    }));
  }
);

export const commonTargetEventsAtom = getCommonPropertyAtom('targetEvents');

export const conditionDesignAtom = atom<TooltipDesign, [SetStateAction<TooltipDesign>], void>(
  (get) => pickDesign(get(selectedConditionAtom)),
  (get, set, newValue) => {
    const currentDesign = pickDesign(get(selectedConditionAtom));
    const nextDesign = typeof newValue === 'function' ? newValue(currentDesign) : newValue;
    set(selectedConditionAtom, (condition) => ({
      ...condition,
      ...nextDesign,
    }));
  }
);

export const conditionFieldCodeAtom = getConditionPropertyAtom('fieldCode');
export const conditionLabelAtom = getConditionPropertyAtom('label');
export const conditionContentModeAtom = getConditionPropertyAtom('contentMode');
export const conditionHtmlAtom = getConditionPropertyAtom('html');
export const conditionEnabledAtom = getConditionPropertyAtom('enabled');

/**
 * 共通デザイン利用フラグの切替。
 * `true -> false` へ切り替える際は、直前の共通デザインを個別設定へ引き継いで見た目の急変を防ぎます。
 */
export const conditionUseCommonDesignAtom = atom<boolean, [boolean], void>(
  (get) => get(selectedConditionAtom).useCommonDesign,
  (get, set, nextUseCommon) => {
    const current = get(selectedConditionAtom);
    const common = get(commonConfigAtom);
    set(selectedConditionAtom, (condition) =>
      produce(condition, (draft) => {
        if (current.useCommonDesign && !nextUseCommon) {
          Object.assign(draft, pickDesign(common));
        }
        draft.useCommonDesign = nextUseCommon;
      })
    );
  }
);

export const resolvedSelectedConditionDesignAtom = atom<TooltipDesign>((get) =>
  resolveTooltipDesign(get(selectedConditionAtom), get(commonConfigAtom))
);

/**
 * すべての条件を「共通デザインを使用する」に切り替えます。
 */
export const applyCommonDesignToAllConditionsAtom = atom(null, (_, set) => {
  set(pluginConditionsAtom, (conditions) =>
    produce(conditions, (draft) => {
      for (const condition of draft) {
        condition.useCommonDesign = true;
      }
    })
  );
});

/**
 * 指定IDの条件の有効/無効を反転します。
 */
export const toggleConditionEnabledAtom = atom(null, (_, set, conditionId: string) => {
  set(pluginConditionsAtom, (conditions) =>
    produce(conditions, (draft) => {
      const target = draft.find((c) => c.id === conditionId);
      if (target) {
        target.enabled = !target.enabled;
      }
    })
  );
});

/**
 * 条件IDごとの警告一覧マップ
 */
export const conditionWarningsMapAtom = atom<ReadonlyMap<string, ConditionWarning[]>>((get) => {
  const conditions = get(pluginConditionsAtom);
  const availableFieldCodes = get(availableFieldCodesAtom);
  const map = new Map<string, ConditionWarning[]>();
  for (const condition of conditions) {
    map.set(condition.id, getConditionWarnings(condition, conditions, availableFieldCodes));
  }
  return map;
});

/**
 * 現在選択中条件の警告一覧
 */
export const selectedConditionWarningsAtom = atom<ConditionWarning[]>((get) => {
  const condition = get(selectedConditionAtom);
  if (!condition) {
    return [];
  }
  return get(conditionWarningsMapAtom).get(condition.id) ?? [];
});
