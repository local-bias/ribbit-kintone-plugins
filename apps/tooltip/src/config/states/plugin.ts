import { createDesignSystemNotifier } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { produce } from 'immer';
import { atom } from 'jotai';
import type { SetStateAction } from 'react';
import { t } from '@/lib/i18n';
import {
  createConfig,
  migrateConfig,
  resolveTooltipDesign,
  restorePluginConfigResult,
  sanitizeCondition,
  sanitizePluginConfig,
} from '@/lib/plugin';
import { PLUGIN_NAME } from '@/lib/static';
import { type ConditionWarning, getConditionWarnings } from '@/lib/tooltip-warnings';
import {
  type AnyPluginConfig,
  LatestPluginConfigSchema,
  type PluginCondition,
  type PluginConfig,
  type TooltipDesign,
} from '@/schema/plugin-config';
import { availableFieldCodesAtom } from './kintone';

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
  const sanitized = sanitizePluginConfig(migrated);
  const validated = LatestPluginConfigSchema.safeParse(sanitized);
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

const storeBundle = createPluginConfigStoreBase<PluginConfig, unknown>({
  restorePluginConfig: restorePluginConfigResult,
  createConfig,
  migrateConfig: migrateImportedConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  initialSelection: 'first',
  notifier,
  beforeSave: ({ set, pluginConfig }) => {
    set(pluginConfigAtom, sanitizePluginConfig(pluginConfig));
  },
  afterSave: ({ set }) => {
    set(configErrorAtom, null);
  },
  beforeExport: sanitizePluginConfig,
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
  isConditionIdUnselectedAtom: isCommonSettingsSelectedAtom,
} = storeBundle;

if (!storeBundle.commonConfigAtom || !storeBundle.getCommonPropertyAtom) {
  throw new Error('commonConfigAtom が初期化されていません');
}

export const commonConfigAtom = storeBundle.commonConfigAtom;
export const getCommonPropertyAtom = storeBundle.getCommonPropertyAtom;

/**
 * サイドバー操作（貼り付け・追加・並び替え）時に各条件を自動サニタイズするラッパー atom
 */
export const sanitizedPluginConditionsAtom = atom(
  (get) => get(pluginConditionsAtom),
  (_, set, next: SetStateAction<PluginCondition[]>) => {
    set(pluginConditionsAtom, (prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      return resolved.map((condition) => sanitizeCondition(condition));
    });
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
