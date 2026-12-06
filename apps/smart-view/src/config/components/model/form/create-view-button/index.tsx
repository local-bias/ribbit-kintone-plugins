import { getAppId, getViews, type kintoneAPI, updateViews } from '@konomi-app/kintone-utilities';
import { Button } from '@mui/material';
import { handleLoadingEndAtom, handleLoadingStartAtom, loadingAtom } from '@repo/jotai';
import { toast } from '@repo/ui/web-components';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, useCallback } from 'react';
import invariant from 'tiny-invariant';
import { allAppViewsAtom } from '@/config/states/kintone';
import { viewIdAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { VIEW_ROOT_ID } from '@/lib/statics';

const ViewCreateButton: FC = () => {
  const loading = useAtomValue(loadingAtom);

  const onClick = useAtomCallback(
    useCallback(async (get, set) => {
      try {
        set(handleLoadingStartAtom);
        const allViews = await get(allAppViewsAtom);

        const views = Object.entries(allViews);

        let viewName = '🔎 高速検索';
        let counter = 1;
        while (views.some(([key]) => key === viewName)) {
          viewName = `🔎 高速検索 (${counter})`;
          counter++;
        }

        const newViews: Record<string, kintoneAPI.view.Parameter> = {
          ...allViews,
          [viewName]: {
            type: 'CUSTOM',
            device: 'ANY',
            pager: false,
            name: viewName,
            html: `<div id='${VIEW_ROOT_ID}'></div>`,
            index: views.length,
          },
        };

        const app = getAppId();
        invariant(app, 'アプリIDが取得できませんでした');
        const guestSpaceId = GUEST_SPACE_ID;
        await updateViews({ app, views: newViews, debug: isDev, guestSpaceId });
        const latestViews = await getViews({ app, preview: true, guestSpaceId, debug: isDev });

        const createdView = latestViews.views[viewName];
        invariant(createdView, '作成した一覧が見つかりませんでした');
        const viewId = createdView.id;

        set(allAppViewsAtom, latestViews.views);
        set(viewIdAtom, viewId);
        toast.success(t('config.app.toast.createView'));
      } catch (error) {
        isDev && console.error(error);
        toast.error(t('config.app.toast.createViewFailed'));
      } finally {
        set(handleLoadingEndAtom);
      }
    }, [])
  );

  return (
    <Button variant='outlined' color='primary' size='large' onClick={onClick} loading={loading}>
      {t('config.app.form.createViewButton.label')}
    </Button>
  );
};

export default ViewCreateButton;
