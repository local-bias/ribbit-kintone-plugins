import { createDesignSystemNotifier, rbToast } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { atom, type SetStateAction, type WritableAtom } from 'jotai';
import type { ReactNode } from 'react';
import invariant from 'tiny-invariant';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import {
  createConfig,
  isTemplateAppConfigured,
  migrateConfig,
  restorePluginConfig,
} from '@/lib/plugin';
import { findDuplicateTemplateAppFieldCodes } from '@/lib/template-app-schema';
import type {
  AnyPluginConfig,
  IndexCreateConfig,
  PluginConfig,
  RecordHeaderConfig,
  TemplateAppConfig,
} from '@/schema/plugin-config';

export type CreatedTemplateAppInfo = {
  appId: string;
  spaceId: string;
  name: string;
};

export const createdTemplateAppAtom = atom<CreatedTemplateAppInfo | null>(null);
export const provisioningTemplateAppAtom = atom(false);
export const provisionTemplateAppErrorAtom = atom<string | null>(null);

const restored = restorePluginConfig();

const saveNotifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

const baseStore = createPluginConfigStoreBase<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => restored,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  notifier: saveNotifier,
  beforeSave: async ({ pluginConfig }) => {
    const duplicates = findDuplicateTemplateAppFieldCodes(pluginConfig.common.templateApp);
    if (duplicates.length > 0) {
      throw new Error(
        `テンプレート管理アプリのフィールド割り当てが重複しています（${duplicates.join(', ')}）。別々のフィールドを指定してください。`
      );
    }
  },
});

export const {
  pluginConfigAtom,
  configErrorAtom,
  handlePluginConditionDeleteAtom,
  exportPluginConfigAtom,
  importPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = baseStore;

invariant(baseStore.commonConfigAtom, 'commonConfigAtom must be initialized');
invariant(baseStore.getCommonPropertyAtom, 'getCommonPropertyAtom must be initialized');

export const commonConfigAtom = baseStore.commonConfigAtom;
export const getCommonPropertyAtom = baseStore.getCommonPropertyAtom;

const createSubPropertyAtom = <Parent extends Record<string, unknown>, K extends keyof Parent>(
  parentAtom: WritableAtom<Parent, [SetStateAction<Parent>], void>,
  key: K
) =>
  atom(
    (get) => get(parentAtom)[key],
    (get, set, next: SetStateAction<Parent[K]>) => {
      const prevParent = get(parentAtom);
      const prevValue = prevParent[key];
      const nextValue =
        typeof next === 'function' ? (next as (prev: Parent[K]) => Parent[K])(prevValue) : next;
      if (Object.is(prevValue, nextValue)) {
        return;
      }
      set(parentAtom, { ...prevParent, [key]: nextValue });
    }
  );

// ─── 共通設定 atom ───────────────────────────────

export const templateAppConfigAtom = getCommonPropertyAtom('templateApp');
export const indexCreateConfigAtom = getCommonPropertyAtom('indexCreate');
export const recordHeaderConfigAtom = getCommonPropertyAtom('recordHeader');
export const commonMemoAtom = getCommonPropertyAtom('memo');

export const templateAppIdAtom = atom((get) => get(templateAppConfigAtom).appId.trim());
export const isTemplateAppConfiguredAtom = atom((get) =>
  isTemplateAppConfigured({ templateApp: get(templateAppConfigAtom) })
);

export const selectTemplateAppAtom = atom(null, (get, set, nextAppId: string) => {
  const prev = get(templateAppConfigAtom);
  if (nextAppId === prev.appId) {
    return;
  }
  set(createdTemplateAppAtom, null);
  set(templateAppConfigAtom, {
    appId: nextAppId,
    nameFieldCode: '',
    dataFieldCode: '',
    categoryFieldCode: '',
    descriptionFieldCode: '',
    targetAppIdFieldCode: '',
    scopeFieldCode: '',
  });
});

export const templateNameFieldCodeAtom = createSubPropertyAtom<TemplateAppConfig, 'nameFieldCode'>(
  templateAppConfigAtom,
  'nameFieldCode'
);
export const templateDataFieldCodeAtom = createSubPropertyAtom<TemplateAppConfig, 'dataFieldCode'>(
  templateAppConfigAtom,
  'dataFieldCode'
);
export const templateCategoryFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'categoryFieldCode'
>(templateAppConfigAtom, 'categoryFieldCode');
export const templateDescriptionFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'descriptionFieldCode'
>(templateAppConfigAtom, 'descriptionFieldCode');
export const templateTargetAppIdFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'targetAppIdFieldCode'
>(templateAppConfigAtom, 'targetAppIdFieldCode');
export const templateScopeFieldCodeAtom = createSubPropertyAtom<
  TemplateAppConfig,
  'scopeFieldCode'
>(templateAppConfigAtom, 'scopeFieldCode');

// 一覧画面「テンプレートから作成」設定 atom
export const indexCreateEnabledAtom = createSubPropertyAtom<IndexCreateConfig, 'enabled'>(
  indexCreateConfigAtom,
  'enabled'
);
export const indexCreateButtonLabelAtom = createSubPropertyAtom<IndexCreateConfig, 'buttonLabel'>(
  indexCreateConfigAtom,
  'buttonLabel'
);
export const indexCreateTargetScopeAtom = createSubPropertyAtom<IndexCreateConfig, 'targetScope'>(
  indexCreateConfigAtom,
  'targetScope'
);
export const indexCreateTargetFieldCodesAtom = createSubPropertyAtom<
  IndexCreateConfig,
  'targetFieldCodes'
>(indexCreateConfigAtom, 'targetFieldCodes');
export const indexCreateExcludeFieldCodesAtom = createSubPropertyAtom<
  IndexCreateConfig,
  'excludeFieldCodes'
>(indexCreateConfigAtom, 'excludeFieldCodes');
export const indexCreateOverwriteModeAtom = createSubPropertyAtom<
  IndexCreateConfig,
  'overwriteMode'
>(indexCreateConfigAtom, 'overwriteMode');
export const indexCreateCategoryFilterAtom = createSubPropertyAtom<
  IndexCreateConfig,
  'categoryFilter'
>(indexCreateConfigAtom, 'categoryFilter');

// レコード画面ヘッダー設定 atom
export const headerEnableApplyOnCreateAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'enableApplyOnCreate'
>(recordHeaderConfigAtom, 'enableApplyOnCreate');
export const headerEnableApplyOnEditAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'enableApplyOnEdit'
>(recordHeaderConfigAtom, 'enableApplyOnEdit');
export const headerEnableSaveOnCreateAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'enableSaveOnCreate'
>(recordHeaderConfigAtom, 'enableSaveOnCreate');
export const headerEnableSaveOnEditAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'enableSaveOnEdit'
>(recordHeaderConfigAtom, 'enableSaveOnEdit');
export const headerEnableSaveOnDetailAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'enableSaveOnDetail'
>(recordHeaderConfigAtom, 'enableSaveOnDetail');
export const headerApplyButtonLabelAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'applyButtonLabel'
>(recordHeaderConfigAtom, 'applyButtonLabel');
export const headerSaveButtonLabelAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'saveButtonLabel'
>(recordHeaderConfigAtom, 'saveButtonLabel');
export const headerDefaultTargetScopeAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'defaultTargetScope'
>(recordHeaderConfigAtom, 'defaultTargetScope');
export const headerDefaultTargetFieldCodesAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'defaultTargetFieldCodes'
>(recordHeaderConfigAtom, 'defaultTargetFieldCodes');
export const headerDefaultExcludeFieldCodesAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'defaultExcludeFieldCodes'
>(recordHeaderConfigAtom, 'defaultExcludeFieldCodes');
export const headerDefaultOverwriteModeAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'defaultOverwriteMode'
>(recordHeaderConfigAtom, 'defaultOverwriteMode');
export const headerAutoApplyTemplateRecordIdAtom = createSubPropertyAtom<
  RecordHeaderConfig,
  'autoApplyTemplateRecordId'
>(recordHeaderConfigAtom, 'autoApplyTemplateRecordId');

// ─── スペースボタン条件設定用 atom ──────────────────

export const conditionNameAtom = getConditionPropertyAtom('name');
export const conditionEnabledAtom = getConditionPropertyAtom('enabled');
export const conditionSpaceFieldIdAtom = getConditionPropertyAtom('spaceFieldId');
export const conditionButtonLabelAtom = getConditionPropertyAtom('buttonLabel');
export const conditionButtonVariantAtom = getConditionPropertyAtom('buttonVariant');
export const conditionActionModeAtom = getConditionPropertyAtom('actionMode');
export const conditionTemplateRecordIdAtom = getConditionPropertyAtom('templateRecordId');
export const conditionCategoryFilterAtom = getConditionPropertyAtom('categoryFilter');
export const conditionTargetScopeAtom = getConditionPropertyAtom('targetScope');
export const conditionTargetFieldCodesAtom = getConditionPropertyAtom('targetFieldCodes');
export const conditionExcludeFieldCodesAtom = getConditionPropertyAtom('excludeFieldCodes');
export const conditionOverwriteModeAtom = getConditionPropertyAtom('overwriteMode');
export const conditionShowOnCreateAtom = getConditionPropertyAtom('showOnCreate');
export const conditionShowOnEditAtom = getConditionPropertyAtom('showOnEdit');
export const conditionMemoAtom = getConditionPropertyAtom('memo');

export const updatePluginConfig = atom(null, async (_get, set, actionComponent?: ReactNode) => {
  try {
    await set(baseStore.updatePluginConfig, actionComponent);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'プラグイン設定の保存に失敗しました。';
    rbToast.error(message);
  }
});

export const handlePluginConfigResetAtom = atom(null, (_get, set) => {
  set(baseStore.handlePluginConfigResetAtom);
  set(createdTemplateAppAtom, null);
  set(provisionTemplateAppErrorAtom, null);
});
