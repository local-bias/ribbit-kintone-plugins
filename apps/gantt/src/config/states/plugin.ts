import { getAppId, getViews, updateViews } from '@konomi-app/kintone-utilities';
import { createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { toast } from '@repo/ui/web-components';
import { produce } from 'immer';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig, VIEW_ROOT_ID } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig, error: configError } = restorePluginConfig();

/**
 * プラグイン設定の読み込み時に発生したエラーを保持するatom
 * エラーがない場合はnull
 */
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
  beforeSave: async ({ pluginConfig }) => {
    const app = getAppId();
    if (!app) {
      return;
    }
    try {
      const { views } = await getViews({
        app,
        preview: true,
        guestSpaceId: GUEST_SPACE_ID,
      });

      const newViews = produce(views, (draft) => {
        for (const condition of pluginConfig.conditions) {
          for (const view of Object.values(draft)) {
            if (view.id === condition.viewId && view.type === 'CUSTOM') {
              view.html = `<div id='${VIEW_ROOT_ID}'></div>`;
              view.pager = false;
            }
          }
        }
      });

      await updateViews({ app, views: newViews, guestSpaceId: GUEST_SPACE_ID });
    } catch (error: unknown) {
      const errorObj = error as { code?: string };
      // 'CB_NO02' is kintone's error code for insufficient system administrator permissions.
      if (errorObj?.code === 'CB_NO02') {
        toast.warning(
          '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。'
        );
      } else {
        console.error('ビューの更新に失敗しました:', error);
      }
    }
  },
});
