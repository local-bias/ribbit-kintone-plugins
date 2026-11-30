import {
  getAppId,
  getViews,
  onFileLoad,
  storePluginConfig,
  updateViews,
} from '@konomi-app/kintone-utilities';
import { toast } from '@repo/ui/web-components';
import { produce } from 'immer';
import { atom } from 'jotai';
import type { ChangeEvent } from 'react';
import invariant from 'tiny-invariant';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { migrateConfig } from '@/lib/plugin';
import { PLUGIN_NAME, VIEW_ROOT_ID } from '@/lib/statics';
import { loadingCountAtom, pluginConfigAtom } from './plugin';

export const updatePluginConfigAtom = atom(null, async (get, set) => {
  try {
    set(loadingCountAtom, (c) => c + 1);
    const storage = await get(pluginConfigAtom);

    const app = getAppId();
    if (!app) {
      throw new Error('アプリのフィールド情報が取得できませんでした');
    }
    const { views } = await getViews({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    });

    const newViews = produce(views, (draft) => {
      for (const condition of storage?.conditions || []) {
        for (const view of Object.values(draft)) {
          if (view.id === condition.viewId && view.type === 'CUSTOM') {
            view.html = `<div id='${VIEW_ROOT_ID}'></div>`;
            view.pager = false;
          }
        }
      }
    });

    let warning: string = '';
    try {
      await updateViews({
        app,
        views: newViews,
        guestSpaceId: GUEST_SPACE_ID,
        debug: isDev,
      });
    } catch (error: any) {
      console.error(error);
      if (error?.code === 'CB_NO02') {
        warning =
          '設定を更新しましたが、システム管理権限がないため、一覧の更新がスキップされました。';
      }
    }

    storePluginConfig(storage!, {
      flatProperties: ['conditions'],
    });
    const backToPluginList = { label: 'プラグイン一覧に戻る', onClick: () => history.back() };
    if (warning) {
      toast.warning(warning, { action: backToPluginList });
    } else {
      toast.success('設定を保存しました', { action: backToPluginList });
    }
  } finally {
    set(loadingCountAtom, (c) => c - 1);
  }
});

export const importPluginConfigAtom = atom(
  null,
  async (_, set, event: ChangeEvent<HTMLInputElement>) => {
    try {
      set(loadingCountAtom, (c) => c + 1);
      const { files } = event.target;
      invariant(files?.length, 'ファイルが見つかりませんでした');
      const [file] = Array.from(files);
      const fileEvent = await onFileLoad(file!);
      const text = (fileEvent.target?.result ?? '') as string;
      set(pluginConfigAtom, migrateConfig(JSON.parse(text)));
      toast.success(t('config.toast.import'));
    } catch (error) {
      toast.error(t('config.error.import'));
      throw error;
    } finally {
      set(loadingCountAtom, (c) => c - 1);
    }
  }
);

export const exportPluginConfigAtom = atom(null, (get, set) => {
  try {
    set(loadingCountAtom, (c) => c + 1);
    const pluginConfig = get(pluginConfigAtom);
    const blob = new Blob([JSON.stringify(pluginConfig, null)], {
      type: 'application/json',
    });
    const url = (window.URL || window.webkitURL).createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${PLUGIN_NAME}-config.json`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(t('config.toast.export'));
  } catch (error) {
    toast.error(t('config.error.export'));
    throw error;
  } finally {
    set(loadingCountAtom, (c) => c - 1);
  }
});
