import { createCustomViewSyncHook, createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { toast } from '@repo/ui/web-components';
import { produce } from 'immer';
import { atom } from 'jotai';
import { smartViewEdition } from '#edition';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import { PLUGIN_NAME, VIEW_ROOT_ID } from '@/lib/statics';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import type { ViewFieldProperty } from './app-fields';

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
} = createToastPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  saveWithReturnAction: true,
  afterSave: async (ctx) => {
    let permissionDenied = false;
    const syncViews = createCustomViewSyncHook<PluginConfig>({
      getViewIds: (pluginConfig) => pluginConfig.conditions.map((c) => c.viewId),
      viewRootId: VIEW_ROOT_ID,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
      onPermissionDenied: (error) => {
        console.error(error);
        permissionDenied = true;
      },
      onError: (error) => {
        console.error(error);
      },
    });
    await syncViews(ctx);
    if (permissionDenied) {
      toast.warning(
        '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。',
        {
          action: {
            label: t('common.config.button.return'),
            onClick: () => history.back(),
          },
        }
      );
      return { skipSuccessNotification: true };
    }
    return undefined;
  },
});

export const viewIdAtom = getConditionPropertyAtom('viewId');
export const viewFieldsAtom = getConditionPropertyAtom('viewFields');
export const handleViewFieldChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: ViewFieldProperty | null) => {
    set(viewFieldsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        if (value === null) {
          draftItem.fieldCode = '';
          draftItem.joinConditionId = null;
        } else {
          draftItem.fieldCode = value.code;
          draftItem.joinConditionId = value.joinConditionId;
        }
      })
    );
  }
);
export const handleViewFieldWidthChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    const parsedWidth = Number(value);
    // 列幅に負の値やInfinity等が指定されると一覧のグリッド表示が崩れるため、0未満は許可しない
    const width = Number.isFinite(parsedWidth) ? Math.max(parsedWidth, 0) : 0;
    set(viewFieldsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.width = width;
      })
    );
  }
);

export const paginationChunkAtom = getConditionPropertyAtom('paginationChunk');
export const extractedInputsAtom = getConditionPropertyAtom('extractedInputs');
export const joinConditionsAtom = getConditionPropertyAtom('joinConditions');
export const formatRulesAtom = getConditionPropertyAtom('formatRules');
export const handleJoinConditionSrcKeyFieldCodeChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.srcKeyFieldCode = value;
      })
    );
  }
);
export const handleJoinConditionDstKeyFieldCodeChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: string) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.dstKeyFieldCode = value;
      })
    );
  }
);
export const handleJoinConditionMultipleRowsChangeAtom = atom(
  null,
  (_, set, rowIndex: number, value: boolean) => {
    set(joinConditionsAtom, (current) =>
      produce(current, (draft) => {
        const draftItem = draft[rowIndex];
        if (!draftItem) {
          return;
        }
        draftItem.isMultipleRowsEnabled = value;
      })
    );
  }
);

export const validJoinConditionsAtom = atom((get) => {
  if (!smartViewEdition.features.join) {
    return [];
  }
  const joinConditions = get(joinConditionsAtom);
  return joinConditions.filter(
    (condition) => condition.dstAppId && condition.srcKeyFieldCode && condition.dstKeyFieldCode
  );
});

export const selectedViewFieldDetailSettingIndexAtom = atom<number | null>(null);

export const FORM_CATEGORY_IDS = [
  'basic',
  'appearance',
  'operations',
  'search',
  'advanced',
] as const;
export type FormCategoryId = (typeof FORM_CATEGORY_IDS)[number];
export const activeFormCategoryAtom = atom<FormCategoryId>('basic');
